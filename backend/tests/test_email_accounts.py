import re
import smtplib
import sqlite3
import time

import pytest
from fastapi.testclient import TestClient

from app import auth, mailer
from app.config import settings
from app.main import app

PASSWORD = 'A long test-only passphrase 42!'
NEW_PASSWORD = 'Another test-only passphrase 77?'
HEADERS = {'X-Zephyr-Request': '1'}
EMAIL = 'alice@example.invalid'


@pytest.fixture
def outbox(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, 'auth_enabled', True)
    monkeypatch.setattr(settings, 'persistence_enabled', True)
    monkeypatch.setattr(settings, 'database_path', str(tmp_path / 'mail.sqlite3'))
    monkeypatch.setattr(auth, 'SCRYPT_N', 2**14)
    monkeypatch.setattr(settings, 'email_delivery', 'smtp')
    monkeypatch.setattr(settings, 'smtp_host', 'smtp.example.invalid')
    monkeypatch.setattr(settings, 'smtp_from', 'Zéphyr <zephyr@example.invalid>')
    monkeypatch.setattr(settings, 'public_base_url', 'https://zephyr.example.invalid')
    messages = []
    monkeypatch.setattr(mailer, 'deliver', messages.append)
    return messages


@pytest.fixture
def client(outbox):
    with TestClient(app, headers=HEADERS) as client:
        yield client


def register(client, email=EMAIL):
    return client.post('/api/auth/register', json={'email': email, 'password': PASSWORD, 'name': 'Alice'})


def token_from(message, kind):
    match = re.search(rf'https://zephyr\.example\.invalid/ui/#{kind}=(\S+)', message.get_content())
    assert match, message.get_content()
    return match.group(1)


def login(client, password=PASSWORD):
    return client.post('/api/auth/login', json={'email': EMAIL, 'password': password})


def test_options_and_forgot_password_when_email_is_off(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, 'auth_enabled', True)
    monkeypatch.setattr(settings, 'persistence_enabled', True)
    monkeypatch.setattr(settings, 'database_path', str(tmp_path / 'off.sqlite3'))
    monkeypatch.setattr(settings, 'email_delivery', 'off')
    with TestClient(app, headers=HEADERS) as client:
        assert client.get('/api/auth/options').json() == {
            'email_delivery': False, 'email_verification_required': False}
        assert client.post('/api/auth/forgot-password', json={'email': EMAIL}).status_code == 503
        assert register(client).status_code == 201  # comportement historique inchangé


def test_registration_sends_a_verification_link_and_keeps_the_account_usable(client, outbox):
    response = register(client)
    assert response.status_code == 201
    assert response.json()['user']['email_verified'] is False
    assert len(outbox) == 1 and outbox[0]['To'] == EMAIL
    assert 'Confirmez' in outbox[0]['Subject']
    token = token_from(outbox[0], 'verify-email')
    assert client.post('/api/auth/verify-email', json={'token': token}).json() == {'status': 'verified'}
    assert client.get('/api/auth/session').json()['user']['email_verified'] is True
    # Lien à usage unique.
    assert client.post('/api/auth/verify-email', json={'token': token}).status_code == 400


def test_invalid_and_expired_verification_links_are_refused(client, outbox, tmp_path):
    register(client)
    token = token_from(outbox[0], 'verify-email')
    assert client.post('/api/auth/verify-email', json={'token': 'x' * 43}).status_code == 400
    with sqlite3.connect(tmp_path / 'mail.sqlite3') as db:
        db.execute('UPDATE email_tokens SET expires_at=?', (time.time() - 1,))
    assert client.post('/api/auth/verify-email', json={'token': token}).status_code == 400
    assert client.get('/api/auth/session').json()['user']['email_verified'] is False


def test_tokens_are_stored_hashed_and_a_resend_replaces_the_previous_link(client, outbox, tmp_path):
    register(client)
    first = token_from(outbox[0], 'verify-email')
    with sqlite3.connect(tmp_path / 'mail.sqlite3') as db:
        assert first not in repr(db.execute('SELECT * FROM email_tokens').fetchall())
    assert client.post('/api/auth/resend-verification', json={'email': EMAIL}).status_code == 202
    second = token_from(outbox[1], 'verify-email')
    assert first != second
    assert client.post('/api/auth/verify-email', json={'token': first}).status_code == 400
    assert client.post('/api/auth/verify-email', json={'token': second}).status_code == 200
    # Plus de nouvel envoi une fois l'adresse confirmée, et même réponse pour un compte inconnu.
    assert client.post('/api/auth/resend-verification', json={'email': EMAIL}).status_code == 202
    assert client.post('/api/auth/resend-verification', json={'email': 'nobody@example.invalid'}).status_code == 202
    assert len(outbox) == 2


def test_required_verification_blocks_sessions_until_confirmed(client, outbox, monkeypatch):
    monkeypatch.setattr(settings, 'email_verification_required', True)
    response = register(client)
    assert response.status_code == 202
    assert response.json() == {'authentication_required': True, 'verification_required': True, 'email': EMAIL}
    assert 'set-cookie' not in response.headers
    assert client.get('/api/auth/session').status_code == 401
    assert login(client, 'wrong password').status_code == 401  # pas d'indice avant un bon mot de passe
    assert login(client).status_code == 403
    assert client.post('/api/auth/verify-email', json={'token': token_from(outbox[0], 'verify-email')}).status_code == 200
    ok = login(client)
    assert ok.status_code == 200 and ok.json()['user']['email_verified'] is True


def test_password_reset_flow_revokes_sessions_and_tokens(client, outbox):
    register(client)
    outbox.clear()
    other = TestClient(app, headers=HEADERS)
    assert login(other).status_code == 200  # seconde session
    assert client.post('/api/auth/forgot-password', json={'email': EMAIL}).json() == {'status': 'accepted'}
    assert len(outbox) == 1 and 'Réinitialisation' in outbox[0]['Subject']
    token = token_from(outbox[0], 'reset-password')
    # Mot de passe invalide : 422 sans consommer le lien.
    assert client.post('/api/auth/reset-password', json={'token': token, 'password': 'short'}).status_code == 422
    assert client.post('/api/auth/reset-password', json={'token': 'z' * 43, 'password': NEW_PASSWORD}).status_code == 400
    assert client.post('/api/auth/reset-password', json={'token': token, 'password': NEW_PASSWORD}).status_code == 200
    assert client.post('/api/auth/reset-password', json={'token': token, 'password': PASSWORD}).status_code == 400
    assert client.get('/api/auth/session').status_code == 401 and other.get('/api/auth/session').status_code == 401
    assert login(client).status_code == 401
    ok = login(client, NEW_PASSWORD)
    assert ok.status_code == 200 and ok.json()['user']['email_verified'] is True
    other.close()


def test_forgot_password_never_reveals_whether_an_account_exists(client, outbox):
    register(client)
    outbox.clear()
    known = client.post('/api/auth/forgot-password', json={'email': EMAIL})
    unknown = client.post('/api/auth/forgot-password', json={'email': 'nobody@example.invalid'})
    assert (known.status_code, known.json()) == (unknown.status_code, unknown.json()) == (202, {'status': 'accepted'})
    assert [m['To'] for m in outbox] == [EMAIL]


def test_new_reset_link_replaces_the_previous_one(client, outbox):
    register(client)
    outbox.clear()
    client.post('/api/auth/forgot-password', json={'email': EMAIL})
    client.post('/api/auth/forgot-password', json={'email': EMAIL})
    old, new = (token_from(m, 'reset-password') for m in outbox)
    assert client.post('/api/auth/reset-password', json={'token': old, 'password': NEW_PASSWORD}).status_code == 400
    assert client.post('/api/auth/reset-password', json={'token': new, 'password': NEW_PASSWORD}).status_code == 200


def test_mail_requests_are_rate_limited_per_address(client, outbox):
    register(client)
    codes = [client.post('/api/auth/forgot-password', json={'email': EMAIL}).status_code for _ in range(4)]
    assert codes == [202, 202, 202, 429]


def test_a_delivery_failure_is_logged_without_failing_the_request(client, outbox, monkeypatch, caplog):
    def broken(message):
        raise OSError('smtp down')
    monkeypatch.setattr(mailer, 'deliver', broken)
    assert register(client).status_code == 201
    assert 'Échec d\'envoi' in caplog.text and EMAIL not in caplog.text


def test_existing_database_gains_the_verification_column(tmp_path):
    path = tmp_path / 'old.sqlite3'
    with sqlite3.connect(path) as db:
        db.executescript('''CREATE TABLE learner_states (learner_id TEXT PRIMARY KEY, payload TEXT NOT NULL);
            CREATE TABLE accounts (user_id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
              password_hash TEXT NOT NULL, name TEXT NOT NULL, learner_id TEXT NOT NULL);
            INSERT INTO accounts VALUES ('u', 'old@example.invalid', 'h', 'Old', 'l');''')
    store = auth.AuthStore(str(path))
    assert store.credentials('old@example.invalid')['email_verified_at'] is None
    auth.AuthStore(str(path))  # idempotent


def test_smtp_delivery_uses_starttls_login_and_a_fragment_link(monkeypatch):
    calls = []

    class FakeSMTP:
        def __init__(self, host, port, timeout, **kw):
            calls.append(('connect', host, port))
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def starttls(self, context): calls.append(('starttls', context.verify_mode.name))
        def login(self, user, password): calls.append(('login', user))
        def send_message(self, message): calls.append(('send', message['To'], message.get_content()))

    monkeypatch.setattr(smtplib, 'SMTP', FakeSMTP)
    for key, value in {'email_delivery': 'smtp', 'smtp_host': 'smtp.example.invalid', 'smtp_port': 587,
                       'smtp_security': 'starttls', 'smtp_username': 'user', 'smtp_password': 'pw',
                       'smtp_from': 'zephyr@example.invalid',
                       'public_base_url': 'https://zephyr.example.invalid/'}.items():
        monkeypatch.setattr(settings, key, value)
    mailer.send('reset-password', 'bob@example.invalid', 'Bob', 'TOKEN123')
    assert [c[0] for c in calls] == ['connect', 'starttls', 'login', 'send']
    assert calls[1][1] == 'CERT_REQUIRED'
    assert 'https://zephyr.example.invalid/ui/#reset-password=TOKEN123' in calls[3][2]


@pytest.mark.parametrize('values', [
    {'email_delivery': 'pigeon'},
    {'email_delivery': 'off', 'email_verification_required': True},
    {'email_delivery': 'smtp', 'smtp_host': '', 'smtp_from': ''},
    {'email_delivery': 'console', 'app_env': 'production'},
    {'email_delivery': 'smtp', 'smtp_host': 'h', 'smtp_from': 'f', 'smtp_security': 'none', 'app_env': 'production'},
    {'email_delivery': 'smtp', 'smtp_host': 'h', 'smtp_from': 'f', 'app_env': 'production',
     'public_base_url': 'http://insecure.example.invalid'},
])
def test_invalid_email_configuration_stops_startup(monkeypatch, values):
    for key, value in values.items():
        monkeypatch.setattr(settings, key, value)
    with pytest.raises(RuntimeError):
        mailer.validate_settings()


def test_existing_accounts_are_grandfathered_when_confirmation_becomes_required(tmp_path, monkeypatch):
    path = tmp_path / 'legacy.sqlite3'
    with sqlite3.connect(path) as db:
        db.executescript('''CREATE TABLE learner_states (learner_id TEXT PRIMARY KEY, payload TEXT NOT NULL);
            CREATE TABLE accounts (user_id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
              password_hash TEXT NOT NULL, name TEXT NOT NULL, learner_id TEXT NOT NULL);
            INSERT INTO accounts VALUES ('u', 'old@example.invalid', 'h', 'Old', 'l');''')
    store = auth.AuthStore(str(path))
    old = store.credentials('old@example.invalid')
    assert old['legacy_account'] == 1 and old['email_verified_at'] is None  # jamais faussement « confirmé »
    token = store.new_session('u', None)
    assert store.authenticate(token, require_verified=True)['email'] == 'old@example.invalid'
    auth.AuthStore(str(path))  # idempotent : la migration ne marque pas deux fois
    assert store.credentials('old@example.invalid')['legacy_account'] == 1


def test_accounts_created_after_the_migration_are_not_grandfathered(client, outbox, monkeypatch):
    assert register(client).status_code == 201
    client.post('/api/auth/logout')
    monkeypatch.setattr(settings, 'email_verification_required', True)
    assert login(client).status_code == 403
    assert client.get('/api/auth/session').status_code == 401


def test_registering_an_existing_address_reveals_nothing_when_confirmation_is_required(client, outbox, monkeypatch):
    monkeypatch.setattr(settings, 'email_verification_required', True)
    first = register(client)
    second = register(client)
    assert first.status_code == second.status_code == 202
    assert first.json() == second.json()
    assert 'set-cookie' not in second.headers
    kinds = [m['Subject'] for m in outbox]
    assert any('Confirmez' in s for s in kinds) and any('déjà un compte' in s for s in kinds)
    exists = next(m for m in outbox if 'déjà un compte' in m['Subject'])
    assert exists['To'] == EMAIL and 'zephyr.example.invalid/ui/' in exists.get_content()
    assert 'token' not in exists.get_content().lower()


def test_registering_an_existing_address_still_conflicts_when_signing_in_immediately(client, outbox):
    assert register(client).status_code == 201
    response = register(client)
    assert response.status_code == 409
