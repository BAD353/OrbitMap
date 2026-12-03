import { useEffect, useRef } from "react";
import {
  CallbackPositionProperty,
  CallbackProperty,
  Cartesian2,
  Cartesian3,
  Color,
  Entity,
  JulianDate,
  Material,
  NearFarScalar,
  PointPrimitive,
  PointPrimitiveCollection,
  Polyline,
  PolylineCollection,
  Quaternion,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  TrackingReferenceFrame,
} from "cesium";
import { useCesium } from "resium";
import { getOrbitPositions, getSatellitePosition, getSatelliteVelocity, getSatellites, setShownOrbits } from "../../services";
import type { SatelliteFilter } from "../../types/satellite/satelliteFilter";
import type { FilterCategory } from "../../types/satellite/filterCategory";
import { getSatelliteColor, isSatelliteShown } from "../../util/satelliteFilter";
import { getTrackingOrientation, getTrackingViewFrom } from "../../util/trackingCamera";

const ORBIT_COLOR: string = "#ffd21f";
const ORBIT_WIDTH: number = 2;

const trackingPositionScratch = new Cartesian3();
const trackingVelocityScratch = new Cartesian3();

export function SatelliteLayer({
  onSelect,
  selectedSatelliteID,
  shownOrbitIDs,
  satelliteFilter,
  colorMode,
  isTracking,
}: {
  onSelect: (id: string) => void;
  selectedSatelliteID: string | undefined;
  shownOrbitIDs: string[];
  satelliteFilter: SatelliteFilter;
  colorMode: FilterCategory;
  isTracking: boolean;
}) {
  const { viewer } = useCesium();

  const satellites = getSatellites();

  const isShownRef = useRef<boolean[]>([]);
  const pointsRef = useRef<PointPrimitive[]>([]);
  const selectedEntityRef = useRef<Entity | undefined>(undefined);

  useEffect(() => {
    isShownRef.current = satellites.map((satellite) =>
      isSatelliteShown(satellite, satelliteFilter),
    );
  }, [satelliteFilter]);

  useEffect(() => {
    if (!viewer) return;

    const collection = new PointPrimitiveCollection();
    viewer.scene.primitives.add(collection);
    
    viewer.clock.shouldAnimate = true;

    const points: PointPrimitive[] = satellites.map((satellite) =>
      collection.add({
        id: satellite.noradID,
        position: Cartesian3.ZERO,
        pixelSize: 15,
        color: Color.fromCssColorString(
          getSatelliteColor(satellite, colorMode),
        ),
        // outlineColor: Color.WHITE,
        // outlineWidth: 2,
        scaleByDistance: new NearFarScalar(200_000, 1.0, 10_000_000, 0.1),
      }),
    );

    pointsRef.current = points;

    const removePreRender = viewer.scene.preRender.addEventListener(
      (_scene, time: JulianDate) => {
        const datetime = (
          time ? JulianDate.toDate(time) : new Date()
        ).getTime();
        let pos: Cartesian3 | undefined;
        for (let i = 0; i < points.length; i++) {
          if (
            satellites.length > i &&
            satellites[i].latestECEFPositions.length > 0 &&
            isShownRef.current[i]
          ) {
            points[i].show = true;

            pos = getSatellitePosition(i, datetime);
            if (!pos) points[i].show = false;
            else points[i].position = pos;
          } else points[i].show = false;
        }
      },
    );

    const handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((click: { position: Cartesian2 }) => {
      const picked = viewer.scene.pick(click.position);
      if (picked?.primitive instanceof PointPrimitive) onSelect(picked.id);
    }, ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      pointsRef.current = [];
      removePreRender();
      handler.destroy();
      if (!viewer.isDestroyed()) viewer.scene.primitives.remove(collection);
    };
  }, [viewer]);

  useEffect(() => {
    for (let i = 0; i < pointsRef.current.length; i++) {
      pointsRef.current[i].color = Color.fromCssColorString(
        getSatelliteColor(satellites[i], colorMode),
      );
    }
  }, [colorMode]);

  useEffect(() => {
    if (!viewer || shownOrbitIDs.length == 0) return;

    setShownOrbits(shownOrbitIDs);

    const collection = new PolylineCollection();
    viewer.scene.primitives.add(collection);

    const polylines: Polyline[] = shownOrbitIDs.map(() =>
      collection.add({
        show: false,
        width: ORBIT_WIDTH,
        material: Material.fromType("Color", {
          color: Color.fromCssColorString(ORBIT_COLOR),
        }),
      }),
    );
    const orbitPositions: Cartesian3[][] = shownOrbitIDs.map(() => []);

    const removePreRender = viewer.scene.preRender.addEventListener(
      (_scene, time: JulianDate) => {
        const datetime = (
          time ? JulianDate.toDate(time) : new Date()
        ).getTime();
        let positions: Cartesian3[] | undefined;
        for (let i = 0; i < polylines.length; i++) {
          positions = getOrbitPositions(shownOrbitIDs[i], datetime, orbitPositions[i]);
          if (!positions) polylines[i].show = false;
          else {
            polylines[i].show = true;
            polylines[i].positions = positions;
          }
        }
      },
    );

    return () => {
      removePreRender();
      setShownOrbits([]);
      if (!viewer.isDestroyed()) viewer.scene.primitives.remove(collection);
    };
  }, [viewer, shownOrbitIDs.join(",")]);

  useEffect(() => {
    //has to be before the effect that adds the entity, so that tracking stops before the entity is removed
    if (!viewer || !isTracking || !selectedEntityRef.current) return;

    const entity = selectedEntityRef.current;
    viewer.trackedEntity = entity;

    return () => {
      if (viewer.isDestroyed()) return;
      if (viewer.trackedEntity == entity) {
        viewer.trackedEntity = undefined;
        viewer.camera.flyTo({
          destination: viewer.camera.position, 
          orientation:viewer.camera.position,
          duration:0.5, 
          complete:()=>{
            // viewer.camera.setView({destination:new Cartesian3(0,0,0),})
          }
        });
      }
    };
  }, [viewer, selectedSatelliteID, isTracking]);

  useEffect(() => {
    if (!viewer || selectedSatelliteID == undefined) return;

    const entity = viewer.entities.add({
      id: `selected-${selectedSatelliteID}`,
      name: selectedSatelliteID,
      position: new CallbackPositionProperty(
        (time: JulianDate | undefined, result?: Cartesian3) => {
          return getSatellitePosition(
            selectedSatelliteID,
            (time ? JulianDate.toDate(time) : new Date()).getTime(),
            result,
          );
        },
        false,
      ),
      point: {
        pixelSize: 12,
        color: Color.YELLOW,
        outlineColor: Color.WHITE,
        outlineWidth: 2,
      },
      //INERTIAL makes the tracking camera use the orientation below as its frame
      trackingReferenceFrame: TrackingReferenceFrame.INERTIAL,
      orientation: new CallbackProperty(
        (time: JulianDate | undefined, result?: Quaternion) => {
          const datetime = (time ? JulianDate.toDate(time) : new Date()).getTime();
          const pos = getSatellitePosition(selectedSatelliteID, datetime, trackingPositionScratch);
          const velocity = getSatelliteVelocity(selectedSatelliteID, datetime, trackingVelocityScratch);
          if (!pos || !velocity) return undefined;
          return getTrackingOrientation(pos, velocity, result);
        },
        false,
      ),
      viewFrom: new CallbackProperty(
        (time: JulianDate | undefined, result?: Cartesian3) => {
          const datetime = (time ? JulianDate.toDate(time) : new Date()).getTime();
          const pos = getSatellitePosition(selectedSatelliteID, datetime, trackingPositionScratch);
          if (!pos) return undefined;
          return getTrackingViewFrom(pos, result);
        },
        false,
      ),
    });

    selectedEntityRef.current = entity;

    return () => {
      selectedEntityRef.current = undefined;
      if (viewer.isDestroyed()) return;
      viewer.entities.remove(entity);
    };
  }, [viewer, selectedSatelliteID]);

  return null;
}
