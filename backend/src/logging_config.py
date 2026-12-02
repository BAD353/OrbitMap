import logging
import sys
import time


def setup_logging(level: str = "INFO") -> None:
    logging.Formatter.converter = time.gmtime  # timestamps in UTC
    logging.basicConfig(
        level=level.upper(),
        format="%(asctime)sZ %(levelname)-8s %(name)s: %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S",
        stream=sys.stdout,
        force=True,
    )

    for noisy in ("psycopg", "psycopg.pool"):
        logging.getLogger(noisy).setLevel(logging.WARNING)