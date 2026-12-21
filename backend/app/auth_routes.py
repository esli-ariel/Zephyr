"""Account endpoints. Tokens are only returned in HttpOnly session cookies."""
import hashlib
import re
import sqlite3
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator
from starlette.concurrency import run_in_threadpool

from app.auth import COOKIE_NAME, SESSION_SECONDS, hash_password, verify_password
from app import mailer
from app.config import settings
from app.persistence import capture_state
from app.sessions import LearnerSession

router = APIRouter(prefix='/api/auth', tags=['Comptes'])


class Credentials(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator('email')
    @classmethod
    def email_format(cls, value):
        value = value.strip().casefold()
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', value):
            raise ValueError('Adresse e-mail invalide.')
        return value


class Registration(Credentials):
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=128)

    @field_validator('name')
    @classmethod
    def name_not_blank(cls, value):
        if not value.strip():
            raise ValueError('Un prénom est requis.')
        return value.strip()


class EmailOnly(BaseModel):
    email: str = Field(min_length=3, max_length=254)

    @field_validator('email')
    @classmethod
    def email_format(cls, value):
        return Credentials.email_format(value)


class TokenOnly(BaseModel):
    token: str = Field(min_length=10, max_length=256)


class PasswordReset(TokenOnly):
    password: str = Field(min_length=8, max_length=128)


GENERIC_LINK_ERROR = 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.'


def store_for(request):
    store = request.app.state.auth
    if store is None:
        raise HTTPException(503, 'Les comptes sont désactivés sur cette installation.')
    return store


def public_session(store, token):
    user = store.authenticate(token, settings.email_verification_required)
    return {'authentication_required': True, 'user': {
        'id': user['user_id'], 'email': user['email'], 'name': user['name'],
        'email_verified': user['email_verified_at'] is not None,
    }, 'learner_id': user['learner_id']}


def set_cookie(response, token):
    response.set_cookie(COOKIE_NAME, token, max_age=SESSION_SECONDS,
                        httponly=True, secure=settings.auth_cookie_secure, samesite='strict', path='/')


LIMITS = {  # action: (par IP, par e-mail) sur 15 minutes
    'login': (30, 10), 'register': (10, 5), 'forgot': (10, 3), 'resend': (10, 3),
    'verify': (20, None), 'reset': (10, None),
}


def throttle(request, store, action, email=None):
    ip = request.client.host if request.client else 'unknown'
    forwarded = request.headers.get('X-Forwarded-For', '').split(',')[-1].strip()
    if settings.trust_proxy_headers and forwarded:
        ip = forwarded
    per_ip, per_mail = LIMITS[action]
    buckets = [(action + ':ip:' + hashlib.sha256(ip.encode()).hexdigest(), per_ip)]
    if email is not None and per_mail is not None:
        buckets.append((action + ':mail:' + hashlib.sha256(email.encode()).hexdigest(), per_mail))
    if not store.throttle(buckets):
        raise HTTPException(429, 'Trop de tentatives. Réessayez dans 15 minutes.', headers={'Retry-After': '900'})


def send_link(store, account, kind, ttl):
    """Émet un lien à usage unique puis l'envoie ; exécuté hors de la réponse HTTP."""
    token = store.issue_email_token(account['user_id'], kind, ttl)
    mailer.send(kind, account['email'], account['name'], token)


@router.get('/options')
async def options():
    return {'email_delivery': mailer.enabled(),
            'email_verification_required': settings.email_verification_required}


@router.get('/session')
async def session(request: Request):
    if not settings.auth_enabled:
        return {'authentication_required': False, 'user': None, 'learner_id': None}
    store = store_for(request)
    token = request.cookies.get(COOKIE_NAME)
    if not store.authenticate(token, settings.email_verification_required):
        raise HTTPException(401, 'Connectez-vous pour accéder à votre compte.')
    return public_session(store, token)


@router.post('/register', status_code=201)
async def register(data: Registration, request: Request, response: Response, background: BackgroundTasks):
    store = store_for(request)
    throttle(request, store, 'register', data.email)
    async with request.app.state.password_workers:
        digest = await run_in_threadpool(hash_password, data.password)
    learner = LearnerSession(learner_id=str(uuid4()))
    learner.agent.learner.set_name(data.name)
    try:
        token, user_id = store.create_account(
            data.email, digest, data.name, learner.learner_id,
            capture_state(learner.agent, learner.assessment),
            open_session=not settings.email_verification_required)
    except sqlite3.IntegrityError:
        if settings.email_verification_required and mailer.enabled():
            # Même réponse qu'une inscription réussie : seule la boîte mail du propriétaire apprend que le compte existe.
            existing = store.credentials(data.email)
            if existing:
                background.add_task(mailer.send, 'account-exists', existing['email'], existing['name'], '')
            response.status_code = 202
            return {'authentication_required': True, 'verification_required': True, 'email': data.email}
        raise HTTPException(409, 'Impossible de créer ce compte. Essayez de vous connecter.') from None
    request.app.state.learners.sessions[learner.learner_id] = learner
    if mailer.enabled():
        background.add_task(send_link, store, {'user_id': user_id, 'email': data.email, 'name': data.name},
                            'verify-email', mailer.VERIFY_TTL)
    if token is None:
        response.status_code = 202
        return {'authentication_required': True, 'verification_required': True, 'email': data.email}
    set_cookie(response, token)
    return public_session(store, token)


@router.post('/login')
async def login(data: Credentials, request: Request, response: Response):
    store = store_for(request)
    throttle(request, store, 'login', data.email)
    account = store.credentials(data.email)
    async with request.app.state.password_workers:
        valid = await run_in_threadpool(verify_password, data.password,
                                         account['password_hash'] if account else store.dummy_password)
    if not valid or account is None:
        raise HTTPException(401, 'Adresse e-mail ou mot de passe incorrect.')
    if settings.email_verification_required and account['email_verified_at'] is None and not account['legacy_account']:
        # Révélé seulement après un mot de passe correct : aucune énumération de comptes.
        raise HTTPException(403, 'Confirmez votre adresse e-mail avant de vous connecter.')
    token = store.new_session(account['user_id'], request.cookies.get(COOKIE_NAME))
    set_cookie(response, token)
    return public_session(store, token)


@router.post('/logout')
async def logout(request: Request, response: Response):
    store_for(request).logout(request.cookies.get(COOKIE_NAME))
    response.delete_cookie(COOKIE_NAME, path='/', secure=settings.auth_cookie_secure,
                           httponly=True, samesite='strict')
    return {'status': 'signed_out'}


@router.post('/verify-email')
async def verify_email(data: TokenOnly, request: Request):
    store = store_for(request)
    throttle(request, store, 'verify')
    if not store.verify_email(data.token):
        raise HTTPException(400, GENERIC_LINK_ERROR)
    return {'status': 'verified'}


async def mail_request(data, request, background, action, kind, ttl, only_unverified):
    store = store_for(request)
    if not mailer.enabled():
        raise HTTPException(503, 'L’envoi d’e-mails n’est pas configuré sur cette installation.')
    throttle(request, store, action, data.email)
    account = store.credentials(data.email)
    if account and not (only_unverified and account['email_verified_at'] is not None):
        background.add_task(send_link, store, account, kind, ttl)
    # Même réponse que le compte existe ou non.
    return {'status': 'accepted'}


@router.post('/forgot-password', status_code=202)
async def forgot_password(data: EmailOnly, request: Request, background: BackgroundTasks):
    return await mail_request(data, request, background, 'forgot', 'reset-password', mailer.RESET_TTL, False)


@router.post('/resend-verification', status_code=202)
async def resend_verification(data: EmailOnly, request: Request, background: BackgroundTasks):
    return await mail_request(data, request, background, 'resend', 'verify-email', mailer.VERIFY_TTL, True)


@router.post('/reset-password')
async def reset_password(data: PasswordReset, request: Request):
    store = store_for(request)
    throttle(request, store, 'reset')
    async with request.app.state.password_workers:
        digest = await run_in_threadpool(hash_password, data.password)
    if not store.reset_password(data.token, digest):
        raise HTTPException(400, GENERIC_LINK_ERROR)
    return {'status': 'password_updated'}
