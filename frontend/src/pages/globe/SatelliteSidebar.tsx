import { useEffect, useState } from "react";
import type { Satellite } from "../../types/satellite/satellite";
import { estimateDecay } from "../../services";
import { getOrbitType, orbitColors } from "../../util/orbitClassification";
import { getCountry, getCountryColor, getCountryName } from "../../util/countryClassification";
import { getMission, missionColors, missionNames } from "../../util/missionClassification";

const objectTypeNames: Record<string, string> = {
  "PAYLOAD": "Satellite",
  "DEBRIS": "Debris",
  "ROCKET BODY": "Rocket body",
};

function formatNumber(value: number | undefined, digits: number, unit: string): string {
  if (value === undefined || value === null) return "-";
  return value.toFixed(digits) + unit;
}

function formatPeriod(period: number | undefined): string {
  if (period === undefined || period === null || period <= 3 * 60) return formatNumber(period, 1, " min");
  const totalMinutes = Math.round(period);
  return Math.floor(totalMinutes / 60) + "h " + (totalMinutes % 60) + "m";
}

function formatDate(date: Date | undefined): string {
  if (!date || isNaN(date.getTime())) return "-";
  return date.toISOString().slice(0, 10);
}

function InfoRow({label, value, color}: {label: string; value: string; color?: string}) {
  return (
    <div className="centered-row" style={{gap:"0.5rem"}}>
      <p className="text" style={styles.infoLabel}>{label}</p>
      {color && (
        <div style={{...styles.colorDot, backgroundColor: color}}/>
      )}
      <p className="text subheading" style={styles.infoValue}>{value}</p>
    </div>
  );
}

export default function SatelliteSidebar({satellite, isTracking, onClose, onTrack}: {satellite: Satellite; isTracking: boolean; onClose: Function; onTrack: Function}) {
  const elset = satellite.latestElset;
  const orbitType = elset ? getOrbitType(elset) : undefined;
  const country = getCountry(satellite);
  const mission = getMission(satellite.info);

  const [estimatedDecay, setEstimatedDecay] = useState<string>("-");

  useEffect(() => {
    if (!satellite.latestElset) {
      setEstimatedDecay("-");
      return;
    }
    let cancelled = false;

    setEstimatedDecay("...");
    estimateDecay(satellite.noradID, (decayDate: Date | undefined) => {
      if (cancelled) return;
      setEstimatedDecay(decayDate ? "~" + formatDate(decayDate) : "100+ years");
    });

    return () => {
      cancelled = true;
    };
  }, [satellite.noradID]);

  return (
    <div className="popup-container" style={styles.sidebar}>
      
    <div className="centered-row" style={{gap:"1rem", justifyContent:"space-between", alignItems:"flex-start"}}>
      <p className="text heading" style={styles.name}>{satellite.info.name}</p>
      <div style={styles.closeButtonContainer} onClick={() => {onClose();}}>
        <img src="/close.svg" style={styles.closeButton}/>
      </div>
     </div> 
     <p className="text" style={styles.infoLabel}>NORAD {satellite.noradID} · {satellite.info.intlDesignator}</p>
      
      <div className="divider"/>
      <div style={styles.infoList}>
        <InfoRow label="type" value={objectTypeNames[satellite.info.objectType] ?? "Unknown"}/>
        <InfoRow label="orbit" value={orbitType ?? "-"} color={orbitType ? orbitColors[orbitType] : undefined}/>
        <InfoRow label="country" value={getCountryName(country)} color={getCountryColor(country)}/>
        <InfoRow label="mission" value={missionNames[mission]} color={missionColors[mission]}/>
        <InfoRow label="launched" value={formatDate(satellite.launchDate)}/>
        <InfoRow label="est. decay" value={estimatedDecay}/>
      </div>

      <div className="divider"/>
      <div style={styles.infoList}>
        <InfoRow label="perigee" value={formatNumber(elset?.periapsis, 1, " km")}/>
        <InfoRow label="apogee" value={formatNumber(elset?.apoapsis, 1, " km")}/>
        <InfoRow label="semimajor axis" value={formatNumber(elset?.semimajor_axis, 1, " km")}/>
        <InfoRow label="eccentricity" value={formatNumber(elset?.eccentricity, 5, "")}/>
        <InfoRow label="inclination" value={formatNumber(elset?.inclination, 2, "°")}/>
        <InfoRow label="period" value={formatPeriod(elset?.period)}/>
      </div>

      <div className="centered-row" style={isTracking ? styles.activeTrackButton : styles.trackButton} onClick={() => {onTrack();}}>
        <p className="text subheading" style={styles.trackLabel}>{isTracking ? "Tracking" : "Track"}</p>
        <img src="/camera.svg" style={styles.trackIcon}/>
      </div>

    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    position: "fixed",
    right: "2rem",
    top: "2rem",
    backgroundColor: "var(--panel)",
    width: "19rem",
    gap: "0.75rem",
  },
  name: {
    fontSize: "1.5rem",
    overflowWrap: "anywhere",
  },
  closeButtonContainer: {
    width: "1.75rem",
    height: "1.75rem",
    flexShrink: 0,
    cursor: "pointer",
  },
  closeButton: {
    display: "block",
    width: "1.75rem",
    height: "1.75rem",
  },
  trackButton: {
    justifyContent: "center",
    gap: "0.5rem",
    padding: "0.25rem",
    border: "1px solid var(--border)",
    cursor: "pointer",
    userSelect: "none",
  },
  activeTrackButton: {
    justifyContent: "center",
    gap: "0.5rem",
    padding: "0.25rem",
    border: "1px solid var(--yellow)",
    cursor: "pointer",
    userSelect: "none",
  },
  trackLabel: {
    fontSize: "0.85rem",
    lineHeight: "1rem",
    height: "1rem",
    position: "relative",
    top: "0.14rem",
  },
  trackIcon: {
    display: "block",
    width: "1.25rem",
    height: "1.25rem",
  },
  infoList: {
    display: "flex",
    flexDirection: "column",
    gap: "0.25rem",
  },
  infoLabel: {
    fontSize: "0.85rem",
    marginRight: "auto",
  },
  infoValue: {
    fontSize: "0.85rem",
  },
  colorDot: {
    width: "0.5rem",
    height: "0.5rem",
    flexShrink: 0,
  },
};
