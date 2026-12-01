"""Konstanten der Integration DryWatch."""

DOMAIN = "drywatch"
VERSION = "0.3.0"

CONF_HOEHE = "hoehe"
CONF_FLAECHE = "flaeche"
CONF_QUELLEN = "quellen"
CONF_LUEFTER = "luefter"
CONF_HAND_START = "hand_start"  # Startwerte für Handwerte (Migration aus Version 1)

# Quellen einer Grösse
Q_SENSOR = "sensor"
Q_HAND = "hand"
Q_KEINE = "keine"
Q_KENNLINIE = "kennlinie"  # nur Luftmenge: aus Druck und Lüfterkennlinie
Q_UEBERSTEUERT = "uebersteuert"  # nur als Herkunft eines Werts: Handwert statt vorhandenem Sensor

# Grössen: Schlüssel → Kürzel des JS-Kerns, Einheit, erlaubte Quellen, Bereich und Schritt der Handeingabe
GROESSEN = {
    "t_aussen": {"kern": "t1", "einheit": "°C", "quellen": (Q_SENSOR, Q_HAND, Q_KEINE), "min": -30, "max": 60, "schritt": 0.1},
    "rf_aussen": {"kern": "h1", "einheit": "%", "quellen": (Q_SENSOR, Q_HAND, Q_KEINE), "min": 0, "max": 100, "schritt": 1},
    "t_zuluft": {"kern": "t2", "einheit": "°C", "quellen": (Q_SENSOR, Q_HAND), "min": -30, "max": 80, "schritt": 0.1},
    "rf_zuluft": {"kern": "h2", "einheit": "%", "quellen": (Q_SENSOR, Q_HAND), "min": 0, "max": 100, "schritt": 1},
    "t_abluft": {"kern": "t3", "einheit": "°C", "quellen": (Q_SENSOR, Q_HAND), "min": -30, "max": 80, "schritt": 0.1},
    "rf_abluft": {"kern": "h3", "einheit": "%", "quellen": (Q_SENSOR, Q_HAND), "min": 0, "max": 100, "schritt": 1},
    "druck": {"kern": "druckMbar", "einheit": "mbar", "quellen": (Q_SENSOR, Q_HAND, Q_KEINE), "min": 0, "max": 30, "schritt": 0.1},
    "luftmenge": {
        "kern": "luftmenge", "einheit": "m³/s", "quellen": (Q_SENSOR, Q_HAND, Q_KENNLINIE, Q_KEINE),
        "min": 0, "max": 100, "schritt": 0.1,
    },
}
PFLICHT = ("t_zuluft", "rf_zuluft", "t_abluft", "rf_abluft")

# Handwerte: nach so vielen Stunden gelten sie als veraltet (Entscheid Martin 01.12.2026)
ALTER_GRENZE_H = {
    "t_aussen": 6, "rf_aussen": 6, "t_zuluft": 6, "rf_zuluft": 6, "t_abluft": 6, "rf_abluft": 6,
    "druck": 24 * 7, "luftmenge": 24 * 7,
}
# Ein Handwert, der einen vorhandenen Sensor übersteuert, läuft nach dieser Zeit ab
UEBERSTEUERN_H = 24

CARD_URL = "/drywatch/drywatch-card.js"
SERVICE_HANDWERT_LOESCHEN = "handwert_loeschen"


def standard_quellen() -> dict:
    """Neuer Stock: alles von Hand (Werte noch leer)."""
    return {g: {"quelle": Q_HAND} for g in GROESSEN}
