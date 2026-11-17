import asyncio

import pytest
from fastapi.testclient import TestClient

from app import main
from app.persistence import capture_state
from app.process_lock import LockTimeout, ProcessLocks


@pytest.fixture
def shared_database(tmp_path, monkeypatch):
    monkeypatch.setattr(main.settings, "persistence_enabled", True)
    monkeypatch.setattr(main.settings, "database_path", str(tmp_path / "shared.sqlite3"))
    monkeypatch.setattr(main.settings, "multi_process", True)
    return tmp_path


def test_process_lock_excludes_other_holders_and_times_out(tmp_path):
    async def scenario():
        first = ProcessLocks(tmp_path, timeout=0.05)
        second = ProcessLocks(tmp_path, timeout=0.05)
        async with first.hold("learner"):
            with pytest.raises(LockTimeout):
                async with second.hold("learner"):
                    pass
            async with second.hold("other"):  # un autre apprenant n'est pas bloqué
                pass
        async with second.hold("learner"):  # libéré à la sortie
            pass
    asyncio.run(scenario())


def test_process_lock_waits_for_release(tmp_path):
    async def scenario():
        locks = ProcessLocks(tmp_path, timeout=2)
        order = []

        async def worker(name, delay):
            async with locks.hold("learner"):
                order.append(name + ":in")
                await asyncio.sleep(delay)
                order.append(name + ":out")

        await asyncio.gather(worker("a", 0.1), worker("b", 0))
        assert order in (["a:in", "a:out", "b:in", "b:out"], ["b:in", "b:out", "a:in", "a:out"])
    asyncio.run(scenario())


def test_request_sees_changes_made_by_another_worker(shared_database):
    with TestClient(main.app) as client:
        learner = client.post("/api/learners").json()["learner_id"]
        headers = {"X-Learner-ID": learner}
        assert client.put("/api/learner/profile", headers=headers, json={
            "name": "Alice", "target_language": "anglais", "level": "A1",
        }).status_code == 200
        # Un autre worker modifie la base pendant que celui-ci garde sa copie en mémoire.
        store = main.app.state.store
        snapshot = store.load(learner)
        snapshot.profile.name = "Écrit par un autre worker"
        store.save(snapshot, learner)
        assert client.get("/api/learner/profile", headers=headers).json()["name"] == "Écrit par un autre worker"
        # La modification suivante part de l'état à jour et le conserve.
        assert client.post("/api/learning/vocabulary", headers=headers, json={
            "word": "hello", "translation": "bonjour",
        }).status_code == 200
        saved = store.load(learner)
        assert saved.profile.name == "Écrit par un autre worker"
        assert [item.word for item in saved.vocabulary] == ["hello"]
        assert (shared_database / "locks" / f"{learner}.lock").exists()


def test_busy_learner_returns_503(shared_database, monkeypatch):
    with TestClient(main.app) as client:
        learner = client.post("/api/learners").json()["learner_id"]
        monkeypatch.setattr(main.app.state.process_locks, "timeout", 0.05)

        async def hold():
            other = ProcessLocks(shared_database / "locks")
            async with other.hold(learner):
                return client.get("/api/learner/profile", headers={"X-Learner-ID": learner})

        # La requête part pendant qu'un autre processus détient le verrou.
        response = asyncio.run(hold())
        assert response.status_code == 503
        assert client.get("/api/learner/profile", headers={"X-Learner-ID": learner}).status_code == 200


def test_multi_process_requires_persistence(tmp_path, monkeypatch):
    monkeypatch.setattr(main.settings, "persistence_enabled", False)
    monkeypatch.setattr(main.settings, "multi_process", True)
    with pytest.raises(RuntimeError):
        with TestClient(main.app):
            pass
