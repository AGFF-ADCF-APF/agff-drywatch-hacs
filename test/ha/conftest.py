"""Fixtures für die HA-Tests (pytest-homeassistant-custom-component)."""

import pytest


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    """custom_components/drywatch für jeden Test laden dürfen."""
    yield
