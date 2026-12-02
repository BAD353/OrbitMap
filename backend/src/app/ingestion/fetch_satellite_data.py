from datetime import datetime, timedelta, timezone
import json
from app.core.space_track import st
import spacetrack.operators as op

import logging

logger = logging.getLogger(__name__)

def fetch_satellite_data(begin_date: datetime, end_date: datetime):
    try:    
        drange = op.inclusive_range(begin_date, end_date)
        logger.info("Fetching data in range: %s", drange)
        new_str_data = st.gp_history(creation_date=drange, format="json")
        new_data = json.loads(new_str_data)
        if type(new_data) == dict and new_data.get("error") is not None:
            raise RuntimeError(new_data.get("error"))
        
        return new_data
    
    except Exception as e:
        logger.error("Fetching satellite data failed. Error: %s.", e)     
        raise e
        return []