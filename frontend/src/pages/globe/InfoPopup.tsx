import { getSatellites } from "../../services";

function countObjectType(objectType: string): number {
  return getSatellites().filter((satellite) => satellite.info.objectType === objectType).length;
}

export default function InfoPopup() {
  const total = getSatellites().length;
  const payloads = countObjectType("PAYLOAD"); //Space-Track object types
  const debris = countObjectType("DEBRIS");
  const rocketBodies = countObjectType("ROCKET BODY");
  const unknown = total - payloads - debris - rocketBodies;

  const objectTypes: {label: string; count: number; color: string}[] = [
    {label: "satellites", count: payloads, color: "var(--hot)"},
    {label: "debris", count: debris, color: "var(--yellow)"},
    {label: "rocket bodies", count: rocketBodies, color: "var(--muted)"},
    {label: "unknown", count: unknown, color: "var(--border)"},
  ];

  return (
    <div className="popup-container" style={styles.popup}>

      <div style={styles.totalRow}>
        <p className="text" style={styles.totalLabel}>tracking</p>
        <p className="text heading">{total}</p>
        <p className="text" style={styles.totalLabel}>objects</p>
      </div>

      <div style={styles.bar}>
        {objectTypes.map((objectType) => (
          <div key={objectType.label} style={{
            flexGrow: objectType.count,
            backgroundColor: objectType.color,
          }}/>
        ))}
      </div>

      <div style={styles.legend}>
        {objectTypes.map((objectType) => (
          <div className="centered-row" key={objectType.label} style={{gap:"0.5rem"}}>
            <div style={{...styles.legendDot, backgroundColor: objectType.color}}/>
            <p className="text" style={styles.legendText}>{objectType.label}</p>
            <p className="text subheading" style={styles.legendCount}>{objectType.count}</p>
          </div>
        ))}
      </div>

    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  popup: {
    position: "fixed",
    left: "50%",
    bottom: "2rem",
    transform: "translateX(-50%)",
    backgroundColor: "var(--panel)",
    width: "17rem",
    gap: "0.75rem",
  },
  totalRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: "0.75rem",
  },
  totalLabel: {
    fontSize: "0.85rem",
    whiteSpace: "nowrap",
  },
  bar: {
    display: "flex",
    flexDirection: "row",
    width: "100%",
    height: "4px",
    gap: "2px",
  },
  legend: {
    display: "flex",
    flexDirection: "column",
    gap: "0.25rem",
  },
  legendDot: {
    width: "0.5rem",
    height: "0.5rem",
    flexShrink: 0,
  },
  legendText: {
    fontSize: "0.85rem",
  },
  legendCount: {
    fontSize: "0.85rem",
    marginLeft: "auto",
  },
};
