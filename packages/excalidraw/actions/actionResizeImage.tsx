import { CODES, KEYS } from "@excalidraw/common";
import {
  isImageElement,
  resizeSingleElement,
  updateFrameMembershipOfSelectedElements,
} from "@excalidraw/element";
import { CaptureUpdateAction } from "@excalidraw/element";
import { isCloseTo } from "@excalidraw/math";

import type { ExcalidrawImageElement } from "@excalidraw/element/types";

import { resizeToOriginalIcon } from "../components/icons";

import { register } from "./register";

import type { AppClassProperties, AppState } from "../types";

/**
 * Returns the image's original (natural) pixel dimensions.
 *
 * For a cropped image, the visible region's 1:1 size is the crop rect measured
 * in natural pixels. For an uncropped image, it's the decoded bitmap's natural
 * size, which is only known once the image has loaded into the cache.
 */
const getImageNaturalSize = (
  element: ExcalidrawImageElement,
  app: AppClassProperties,
): { width: number; height: number } | null => {
  if (element.crop) {
    return { width: element.crop.width, height: element.crop.height };
  }

  if (!element.fileId) {
    return null;
  }

  // The cache stores either the decoded HTMLImageElement or a Promise while it
  // is still loading. Duck-type on `naturalWidth` instead of using
  // `instanceof HTMLImageElement` so this is robust across realms/bundles (a
  // Promise has no `naturalWidth`).
  const cached = app.imageCache.get(element.fileId)?.image;
  if (
    cached &&
    "naturalWidth" in cached &&
    cached.naturalWidth > 0 &&
    cached.naturalHeight > 0
  ) {
    return { width: cached.naturalWidth, height: cached.naturalHeight };
  }

  return null;
};

const getSelectedImages = (
  appState: Readonly<AppState>,
  app: AppClassProperties,
) => app.scene.getSelectedElements(appState).filter(isImageElement);

const getResizableImages = (
  appState: Readonly<AppState>,
  app: AppClassProperties,
) =>
  getSelectedImages(appState, app).filter((element) => {
    const naturalSize = getImageNaturalSize(element, app);
    return (
      naturalSize !== null &&
      !(
        isCloseTo(element.width, naturalSize.width) &&
        isCloseTo(element.height, naturalSize.height)
      )
    );
  });

export const actionResizeToOriginalSize = register({
  name: "resizeToOriginalSize",
  label: "labels.resizeToOriginalSize",
  icon: resizeToOriginalIcon,
  trackEvent: { category: "element" },
  keywords: ["image", "original", "reset", "size", "100%"],
  perform: (elements, appState, _, app) => {
    const elementsMap = app.scene.getNonDeletedElementsMap();
    // The action is always offered for images (so it's discoverable), but it's
    // idempotent: if nothing is actually off its original size, do nothing.
    const resizableImages = getResizableImages(appState, app);

    if (resizableImages.length === 0) {
      return false;
    }

    for (const element of resizableImages) {
      const naturalSize = getImageNaturalSize(element, app)!;

      resizeSingleElement(
        naturalSize.width,
        naturalSize.height,
        element,
        element,
        elementsMap,
        app.scene,
        "se",
        { shouldResizeFromCenter: true },
      );
    }

    return {
      elements: updateFrameMembershipOfSelectedElements(
        app.scene.getElementsIncludingDeleted(),
        appState,
        app,
      ),
      appState,
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    };
  },
  // always offered for image selections (even when it would be a no-op) so it's
  // easy to find; `perform` guarantees idempotency.
  predicate: (elements, appState, _, app) =>
    getSelectedImages(appState, app).length > 0,
  keyTest: (event, appState, elements, app) =>
    event.shiftKey &&
    event.code === CODES.O &&
    !event[KEYS.CTRL_OR_CMD] &&
    !event.altKey &&
    getSelectedImages(appState, app).length > 0,
});
