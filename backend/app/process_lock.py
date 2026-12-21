"""Verrou inter-processus par apprenant, pour exécuter plusieurs workers API."""
import asyncio
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path

try:
    import fcntl
except ImportError:  # Windows : le mode multi-processus n'est pas disponible.
    fcntl = None


class LockTimeout(Exception):
    """Le verrou d'un apprenant est resté occupé trop longtemps."""


def available() -> bool:
    return fcntl is not None


class ProcessLocks:
    def __init__(self, directory: str | Path, timeout: float = 30.0, poll: float = 0.025):
        if fcntl is None:
            raise RuntimeError("MULTI_PROCESS=true nécessite un système POSIX (macOS ou Linux).")
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True)
        self.timeout = timeout
        self.poll = poll

    @asynccontextmanager
    async def hold(self, key: str):
        # flock non bloquant + attente asynchrone : aucun thread n'est immobilisé.
        # Le verrou appartient au descripteur : il est libéré même si le processus meurt.
        fd = os.open(self.directory / f"{key}.lock", os.O_CREAT | os.O_RDWR, 0o600)
        deadline = time.monotonic() + self.timeout
        try:
            while True:
                try:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    if time.monotonic() >= deadline:
                        raise LockTimeout(key) from None
                    await asyncio.sleep(self.poll)
            yield
        finally:
            os.close(fd)  # la fermeture libère le verrou
