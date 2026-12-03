import { useRef, useState } from "react";
import type { SatelliteFilter } from "../../types/satellite/satelliteFilter";
import type { SatelliteCounts } from "../../types/satellite/satelliteCounts";
import type { FilterCategory } from "../../types/satellite/filterCategory";
import type { Country } from "../../types/satellite/country";
import { getSatellites } from "../../services";
import { orbitColors, orbitTypes } from "../../util/orbitClassification";
import { getCountries, getCountryColor, getCountryName } from "../../util/countryClassification";
import { missions, missionColors, missionNames } from "../../util/missionClassification";
import { countSatellites, getDefaultSatelliteFilter } from "../../util/satelliteFilter";

const DEFAULT_CHECKBOX_COLOR: string = "rgb(255, 241, 176)";

const FILTER_CHANGE_DELAY: number = 250;

function FilterCheckbox({label, color, checked, onClick, onDoubleClick, count}: {label: string; color: string; checked: boolean; onClick: Function; onDoubleClick?: Function; count?: number}) {
  return (
    <div className="centered-row" style={styles.filterRow} onClick={(event) => {
      //detail is the number of clicks in a row
      if (event.detail === 2 && onDoubleClick) onDoubleClick();
      else onClick();
    }}>
      <div className="checkbox" style={{
        borderColor: color,
        backgroundColor: checked ? color : "transparent",
      }}>
        {checked && (
          <img src="/check.svg" style={styles.checkmark}/>
        )}
      </div>
      <p className="text subheading checkbox-label">{label}</p>
      {count !== undefined && (
        <p className="text checkbox-label" style={styles.count}>{count}</p>
      )}
    </div>
  );
}

const TABS: {category: FilterCategory; label: string}[] = [
  {category: "orbit", label: "Orbit"},
  {category: "country", label: "Country"},
  {category: "mission", label: "Mission"},
];

export default function FilterPopup({onChange, onColorModeChange} : {onChange: Function; onColorModeChange: Function}) {
  const [satelliteFilter, setSatelliteFilter] = useState<SatelliteFilter>(() => getDefaultSatelliteFilter(getSatellites()));
  const [activeTab, setActiveTab] = useState<FilterCategory>("orbit");
  const [colorMode, setColorMode] = useState<FilterCategory>("orbit");
  const [counts] = useState<SatelliteCounts>(() => countSatellites(getSatellites()));
  const [countries] = useState<Country[]>(() => getCountries(getSatellites()));
  const [search, setSearch] = useState<string>("");

  const changeTimeoutRef = useRef<number | undefined>(undefined);

  function changeFilter(newSatelliteFilter: SatelliteFilter) {
    setSatelliteFilter(newSatelliteFilter);
    //the globe is updated a bit later, so that the first click of a double click doesn't flash on it
    clearTimeout(changeTimeoutRef.current);
    changeTimeoutRef.current = setTimeout(() => {
      onChange(newSatelliteFilter);
    }, FILTER_CHANGE_DELAY);
  }

  function matchesSearch(label: string): boolean {
    return label.toLowerCase().includes(search.trim().toLowerCase());
  }

  function clearFilters() {
    changeFilter(getDefaultSatelliteFilter(getSatellites()));
    setSearch("");
    setColorMode("orbit");
    onColorModeChange("orbit");
  }

  function toggleFilter(category: FilterCategory, key: string) {
    const categoryFilter: Record<string, boolean> = satelliteFilter[category];
    const keys = Object.keys(categoryFilter);
    const newCategoryFilter: Record<string, boolean> = {...categoryFilter};

    if (keys.every((k) => categoryFilter[k])) {
      //everything is selected (first press), so select only the pressed one
      for (const k of keys) newCategoryFilter[k] = k === key;
    } else {
      newCategoryFilter[key] = !categoryFilter[key];
      if (keys.every((k) => !newCategoryFilter[k])) {
        //nothing is selected, so go back to everything
        for (const k of keys) newCategoryFilter[k] = true;
      }
    }

    const newSatelliteFilter = {
      ...satelliteFilter,
      [category]: newCategoryFilter,
    } as SatelliteFilter;
    changeFilter(newSatelliteFilter);
  }

  function selectAllExcept(category: FilterCategory, key: string) {
    const newCategoryFilter: Record<string, boolean> = {};
    for (const k of Object.keys(satelliteFilter[category])) newCategoryFilter[k] = k !== key;

    const newSatelliteFilter = {
      ...satelliteFilter,
      [category]: newCategoryFilter,
    } as SatelliteFilter;
    changeFilter(newSatelliteFilter);
  }

  return (
    <div className="popup-container" style={styles.sidebar}>
      
    <div className="centered-row" style={{gap:"1rem", justifyContent:"space-between"}}>
      <p className="text subheading">Filter satellites</p>
      <p className="text" style={styles.clearButton} onClick={() => {clearFilters();}}>Clear</p>
    </div> 
      
    <div className="centered-row" style={{gap:"1rem"}}>
      {TABS.map((tab) => (
        <p
          key={tab.category}
          className={activeTab === tab.category ? "text subheading" : "text"}
          style={activeTab === tab.category ? styles.activeTab : styles.tab}
          onClick={() => {
            setActiveTab(tab.category);
            setSearch("");
          }}
        >{tab.label}</p>
      ))}
    </div>

    <div className="divider"/>
    <FilterCheckbox
      label="Use for colors"
      color={DEFAULT_CHECKBOX_COLOR}
      checked={colorMode === activeTab}
      onClick={() => {
        setColorMode(activeTab);
        onColorModeChange(activeTab);
      }}
    />
    <div className="divider"/>
    <div style={styles.filterArea}>
    {activeTab !== "orbit" && (
      <input
        className="text search-input"
        placeholder="Search..."
        value={search}
        onChange={(event) => {setSearch(event.target.value);}}
      />
    )}
    <div className="scroll-list" style={styles.filterList}>
      {activeTab === "orbit" && orbitTypes.map((orbitType) => (
        <FilterCheckbox
          key={orbitType}
          label={orbitType}
          color={orbitColors[orbitType]}
          checked={satelliteFilter.orbit[orbitType]}
          count={counts.orbit[orbitType]}
          onClick={() => {toggleFilter("orbit", orbitType);}}
          onDoubleClick={() => {selectAllExcept("orbit", orbitType);}}
        />
      ))}
      {activeTab === "country" && countries.filter((country) => matchesSearch(getCountryName(country))).map((country) => (
        <FilterCheckbox
          key={country}
          label={getCountryName(country)}
          color={getCountryColor(country)}
          checked={satelliteFilter.country[country]}
          count={counts.country[country]}
          onClick={() => {toggleFilter("country", country);}}
          onDoubleClick={() => {selectAllExcept("country", country);}}
        />
      ))}
      {activeTab === "mission" && missions.filter((mission) => matchesSearch(missionNames[mission])).map((mission) => (
        <FilterCheckbox
          key={mission}
          label={missionNames[mission]}
          color={missionColors[mission]}
          checked={satelliteFilter.mission[mission]}
          count={counts.mission[mission]}
          onClick={() => {toggleFilter("mission", mission);}}
          onDoubleClick={() => {selectAllExcept("mission", mission);}}
        />
      ))}
    </div>
    </div>

    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    position: "fixed",
    right: "2rem",
    bottom: "2rem",
    backgroundColor: "var(--panel)",
    width: "17rem",
    gap: "0.5rem",
  },
  tab: {
    cursor: "pointer",
    userSelect: "none",
    borderBottom: "1px solid transparent",
  },
  clearButton: {
    cursor: "pointer",
    userSelect: "none",
    fontSize: "0.85rem",
  },
  activeTab: {
    cursor: "pointer",
    userSelect: "none",
    borderBottom: "1px solid var(--yellow)",
  },
  filterList: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    flexGrow: 1,
    minHeight: 0,
    overflowY: "auto",
  },
  filterArea: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    height: "16rem",
  },
  count: {
    marginLeft: "auto",
    paddingRight: "0.5rem",
  },
  filterRow: {
    gap: "1rem",
    cursor: "pointer",
    userSelect: "none",
  },
  checkmark: {
    display: "block",
    width: "100%",
    height: "100%",
  },
};
