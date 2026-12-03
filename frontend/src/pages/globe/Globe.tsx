import { useEffect, useRef, useState } from "react";
import {
  Viewer as CesiumViewer,
  ImageryLayer,
  IonImageryProvider,
  Ion
} from "cesium";
import { Viewer, type CesiumComponentRef, useCesium } from "resium";
import {
  getSatelliteByID,
  getSatellites,
  launchPropagation,
} from "../../services";
import type { Satellite } from "../../types/satellite/satellite";
import type { SatelliteFilter } from "../../types/satellite/satelliteFilter";
import type { FilterCategory } from "../../types/satellite/filterCategory";
import { getDefaultSatelliteFilter, isSatelliteShown } from "../../util/satelliteFilter";
import { SatelliteLayer } from "./SatelliteLayer";
import SatelliteSidebar from "./SatelliteSidebar";
import FilterPopup from "./FilterPopup";
import InfoPopup from "./InfoPopup";

const MAX_ZOOM_DISTANCE: number = 1000_000_000;
const MIN_ZOOM_DISTANCE: number = 100_000;

Ion.defaultAccessToken = import.meta.env.VITE_CESIUM_ION_TOKEN;

function IonTileset({isSatelliteTracked}:{isSatelliteTracked: boolean}) {
  const { viewer } = useCesium();

  useEffect(()=>{
    if (!viewer) return;
    if (isSatelliteTracked) {
      // viewer.scene.screenSpaceCameraController.minimumZoomDistance = MIN_TRACKING_ZOOM_DISTANCE;
    } else { 
      // viewer.scene.screenSpaceCameraController.minimumZoomDistance = MIN_ZOOM_DISTANCE;
    }
  },[isSatelliteTracked]);

  useEffect(() => {
    if (!viewer) return;
    let dayLayer: ImageryLayer;
    let nightLayer: ImageryLayer;
    let cancelled = false;

    viewer.scene.debugShowFramesPerSecond = true;

    viewer.scene.globe.enableLighting = true;
    
    viewer.scene.screenSpaceCameraController.enableTranslate = false;
    viewer.scene.screenSpaceCameraController.enableTilt = false;
    viewer.scene.screenSpaceCameraController.maximumZoomDistance = MAX_ZOOM_DISTANCE;
    viewer.scene.screenSpaceCameraController.minimumZoomDistance = MIN_ZOOM_DISTANCE;

    async function loadTileset() {
      if (!viewer) return;
      try {
        if (cancelled) {
          dayLayer.destroy();
          nightLayer.destroy();
          return;
        }

        const layers = viewer.imageryLayers;
        layers.removeAll(); //base layer

        dayLayer = ImageryLayer.fromProviderAsync(
          IonImageryProvider.fromAssetId(
            3830182
          )
        );
        dayLayer.dayAlpha = 1.0;
        dayLayer.nightAlpha = 0.0;

        nightLayer = ImageryLayer.fromProviderAsync(
          IonImageryProvider.fromAssetId(
            3812
          )
        );
        nightLayer.dayAlpha = 0.0;
        nightLayer.nightAlpha = 1.0;
        nightLayer.brightness = 2.0;

        layers.add(dayLayer);
        layers.add(nightLayer);

        await viewer.zoomTo(dayLayer);
      } catch (error) {
        console.error("Failed to load ion tileset:", error);
      }
    }

    loadTileset();

    return () => {
      cancelled = true;
    };
  }, [viewer]);

  return null;
}

function Globe() {
  const ref = useRef<CesiumComponentRef<CesiumViewer>>(null);

  const selectedSatelliteIDRef = useRef<
    string | undefined
  >(undefined);

  const [selectedSatellite, setSelectedSatellite] = useState<
    Satellite | undefined
  >(undefined);

  const [isTracking, setTracking] = useState(false);

  const [satelliteFilter, setSatelliteFilter] = useState<SatelliteFilter>(() => getDefaultSatelliteFilter(getSatellites()));

  const [colorMode, setColorMode] = useState<FilterCategory>("orbit");

  // const [satellites, setSatellites] = useState<Satellite[]>([]);

  useEffect(() => {
    launchPropagation(() => {
      if (selectedSatelliteIDRef.current)
        setSelectedSatellite(getSatelliteByID(selectedSatelliteIDRef.current));
    });
  }, []);

  return (
    <div style={styles.mapWrapper}>
      <Viewer full timeline={false} ref={ref}
        animation={false}
        baseLayerPicker={false}
        fullscreenButton={false}
        geocoder={false}
        homeButton={false}
        infoBox={false}
        navigationHelpButton={false}
        sceneModePicker={false}
        selectionIndicator={false}
        resolutionScale={0.75}
        msaaSamples={1}
        >
        <IonTileset isSatelliteTracked={isTracking} />
        <SatelliteLayer
          onSelect={(id: string) => {
            if (selectedSatelliteIDRef.current !== id) setTracking(false);
            selectedSatelliteIDRef.current = id;
            setSelectedSatellite(getSatelliteByID(id));
          }}
          selectedSatelliteID={selectedSatelliteIDRef.current}
          shownOrbitIDs={selectedSatelliteIDRef.current ? [selectedSatelliteIDRef.current] : []}
          satelliteFilter={satelliteFilter}
          colorMode={colorMode}
          isTracking={isTracking}
        />
      </Viewer>
      {selectedSatellite && (
        <SatelliteSidebar satellite={selectedSatellite} isTracking={isTracking} onClose={()=>{
          selectedSatelliteIDRef.current = undefined;
          setSelectedSatellite(undefined);
          setTracking(false);
        }} onTrack={()=>{
          setTracking(!isTracking);
        }}/>
      )}
      <FilterPopup onChange={(newSatelliteFilter: SatelliteFilter)=>{
        setSatelliteFilter(newSatelliteFilter);
        if (selectedSatellite && !isSatelliteShown(selectedSatellite, newSatelliteFilter)) {
          selectedSatelliteIDRef.current = undefined;
          setSelectedSatellite(undefined);
          setTracking(false);
        }
      }} onColorModeChange={(newColorMode: FilterCategory)=>{
        setColorMode(newColorMode);
      }}/>
      <InfoPopup />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  mapWrapper: {
    width: "100vw",
    height: "100vh",
  },
  sidebar: {
    position: "fixed",
    right: "10px",
    top: "10px",
    width: "300px",
    height: "400px",
    backgroundColor: "white",
  },
};

export default Globe;
