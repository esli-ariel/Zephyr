import pytest

from app.config import settings
from app.llm.openrouter import OpenRouterClient

from tests.test_auth import account_database, client, register  # noqa: F401 (fixtures)


@pytest.mark.parametrize("extraction", ["null", RuntimeError("indisponible")])
def test_chat_answers_when_profile_extraction_fails(client, monkeypatch, extraction):
    learner = {"X-Learner-ID": register(client).json()["learner_id"]}

    async def chat(self, messages):
        if "extracteur" in messages[0]["content"]:
            if isinstance(extraction, Exception):
                raise extraction
            return extraction
        return "Bonjour !"

    monkeypatch.setattr(OpenRouterClient, "chat", chat)
    before = client.get("/api/learner/profile", headers=learner).json()
    response = client.post("/api/chat", headers=learner, json={"message": "Hello"})
    assert response.status_code == 200
    assert response.json()["response"] == "Bonjour !"
    assert client.get("/api/learner/profile", headers=learner).json() == before
    assert client.get("/api/chat/memory", headers=learner).json()["message_count"] == 2


def test_ai_routes_are_limited_per_account(client, monkeypatch):
    monkeypatch.setattr(settings, "llm_rate_limit", 2)
    alice = {"X-Learner-ID": register(client).json()["learner_id"]}

    async def chat(self, messages):
        return "null" if "extracteur" in messages[0]["content"] else "Bonjour !"

    monkeypatch.setattr(OpenRouterClient, "chat", chat)
    send = lambda headers: client.post("/api/chat", headers=headers, json={"message": "Hello"})
    assert [send(alice).status_code for _ in range(3)] == [200, 200, 429]
    assert client.get("/api/learner/profile", headers=alice).status_code == 200
    bob = {"X-Learner-ID": register(client, "bob@example.invalid").json()["learner_id"]}
    assert send(bob).status_code == 200
