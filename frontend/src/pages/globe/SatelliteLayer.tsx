import { useEffect, useRef } from "react";
import {
  CallbackPositionProperty,
  Cartesian2,
  Cartesian3,
  Color,
  HeadingPitchRoll,
  JulianDate,
  NearFarScalar,
  PointPrimitive,
  PointPrimitiveCollection,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
} from "cesium";
import { useCesium } from "resium";
import { getSatellitePosition, getSatellites } from "../../services";
import type { SatelliteFilter } from "../../types/satellite/satelliteFilter";
import type { FilterCategory } from "../../types/satellite/filterCategory";
import { getSatelliteColor, isSatelliteShown } from "../../util/satelliteFilter";

export function SatelliteLayer({
  onSelect,
  selectedSatelliteID,
  satelliteFilter,
  colorMode,
}: {
  onSelect: (id: string) => void;
  selectedSatelliteID: string | undefined;
  satelliteFilter: SatelliteFilter;
  colorMode: FilterCategory;
}) {
  const { viewer } = useCesium();

  const satellites = getSatellites();

  const isShownRef = useRef<boolean[]>([]);
  const pointsRef = useRef<PointPrimitive[]>([]);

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
      viewFrom: new Cartesian3(-200_000, 100_000, 200_000),
    });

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
      viewer.entities.remove(entity);
    };
  }, [viewer, selectedSatelliteID]);

  return null;
}
