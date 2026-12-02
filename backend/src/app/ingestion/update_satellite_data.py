from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from app.ingestion.fetch_satellite_data import fetch_satellite_data
from app.ingestion.ingest_satellite_data_range import ingest_satellite_data_range
from db import pool
from psycopg import Connection

import logging

logger = logging.getLogger(__name__)

def update_satellite_data(conn: Connection, seeding: bool):
    logger.info("Updating satellite")
    print("Print Updating satellite")

    new_data = []
    now = datetime.now(timezone.utc)
    fetch_from = None

    new_last_creation_date = None

    if seeding: 
        fetch_from = now - timedelta(days=10)
        new_last_creation_date = fetch_from
    else:
        last_update, last_creation_date = conn.execute("""
            SELECT updated_at, last_creation_date 
            FROM database_state 
            WHERE id = true
        """).fetchone()

        # gap too short: ignoring update request
        if (now - last_update < timedelta(hours=1)): 
            return (False, None)

        # fetch for the max time - 1h in case of space-track adding some old elsets retroactively
        fetch_from = last_creation_date - timedelta(hours=1) 
        new_last_creation_date = last_creation_date


    begin_date = fetch_from
    while begin_date < now:

        candidate_last_creation_date = ingest_satellite_data_range(conn, begin_date, min(now,begin_date+timedelta(days=1))) 
        if candidate_last_creation_date is not None:
            new_last_creation_date = max(new_last_creation_date, candidate_last_creation_date)    

        begin_date += timedelta(days=1)

    return (True, new_last_creation_date)


# {
#         "CCSDS_OMM_VERS": "3.0",
#         "COMMENT": "GENERATED VIA SPACE-TRACK.ORG API",
#         "CREATION_DATE": "2026-10-04T11:26:17",
#         "ORIGINATOR": "18 SPCS",
#         "OBJECT_NAME": "PEGASUS R/B",
#         "OBJECT_ID": "2016-078J",
#         "CENTER_NAME": "EARTH",
#         "REF_FRAME": "TEME",
#         "TIME_SYSTEM": "UTC",
#         "MEAN_ELEMENT_THEORY": "SGP4",
#         "EPOCH": "2026-10-04T07:25:03.715392",
#         "MEAN_MOTION": "16.14714114",
#         "ECCENTRICITY": "0.00090930",
#         "INCLINATION": "34.9185",
#         "RA_OF_ASC_NODE": "136.2717",
#         "ARG_OF_PERICENTER": "301.4840",
#         "MEAN_ANOMALY": "58.5013",
#         "EPHEMERIS_TYPE": "0",
#         "CLASSIFICATION_TYPE": "U",
#         "NORAD_CAT_ID": "41892",
#         "ELEMENT_SET_NO": "999",
#         "REV_AT_EPOCH": "54708",
#         "BSTAR": "0.00059250000000",
#         "MEAN_MOTION_DOT": "0.00818166",
#         "MEAN_MOTION_DDOT": "0.0003952400000",
#         "SEMIMAJOR_AXIS": "6612.080",
#         "PERIOD": "89.180",
#         "APOAPSIS": "239.957",
#         "PERIAPSIS": "227.932",
#         "OBJECT_TYPE": "ROCKET BODY",
#         "RCS_SIZE": "LARGE",
#         "COUNTRY_CODE": "US",
#         "LAUNCH_DATE": "2016-12-15",
#         "SITE": "ERAS",
#         "DECAY_DATE": null,
#         "FILE": "5383016",
#         "GP_ID": "351102645",
#         "TLE_LINE0": "0 PEGASUS R/B",
#         "TLE_LINE1": "1 41892U 16078J   26277.30907078  .00818166  39524-3  59250-3 0  9994",
#         "TLE_LINE2": "2 41892  34.9185 136.2717 0009093 301.4840  58.5013 16.14714114547080"
#     }