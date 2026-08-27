import { CODES } from "@excalidraw/common";

import type { ImageCrop } from "@excalidraw/element/types";

import { Excalidraw } from "../index";
import { actionResizeToOriginalSize } from "../actions";

import { API } from "./helpers/api";
import { Keyboard } from "./helpers/ui";
import { render } from "./test-utils";

const { h } = window;

const seedImageCache = (
  fileId: string,
  naturalWidth: number,
  naturalHeight: number,
) => {
  const image = new Image();
  Object.defineProperty(image, "naturalWidth", { value: naturalWidth });
  Object.defineProperty(image, "naturalHeight", { value: naturalHeight });
  h.app.imageCache.set(fileId as any, {
    image,
    mimeType: "image/png",
  });
};

describe("resize image to original size", () => {
  beforeEach(async () => {
    await render(<Excalidraw handleKeyboardGlobally={true} />);
  });

  it("resizes an uncropped image back to its natural pixel size", () => {
    seedImageCache("file1", 800, 400);

    const image = API.createElement({
      type: "image",
      fileId: "file1",
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    API.setElements([image]);
    API.setSelectedElements([image]);

    API.executeAction(actionResizeToOriginalSize);

    const resized = API.getElement(image);
    expect(resized.width).toBeCloseTo(800);
    expect(resized.height).toBeCloseTo(400);
    // resize-from-center keeps the element centered
    expect(resized.x + resized.width / 2).toBeCloseTo(100 + 200 / 2);
    expect(resized.y + resized.height / 2).toBeCloseTo(100 + 100 / 2);
  });

  it("is idempotent: repeated invocations never grow the image", () => {
    seedImageCache("file1", 800, 400);

    const image = API.createElement({
      type: "image",
      fileId: "file1",
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    API.setElements([image]);
    API.setSelectedElements([image]);

    // first invocation snaps to natural size
    API.executeAction(actionResizeToOriginalSize);
    expect(API.getElement(image).width).toBeCloseTo(800);
    expect(API.getElement(image).height).toBeCloseTo(400);

    // the action stays visible (discoverable) even once at natural size...
    expect(
      actionResizeToOriginalSize.predicate!(
        h.elements,
        h.state,
        h.app.props,
        h.app,
      ),
    ).toBe(true);

    // ...but forcing further invocations is a no-op (never 2x's the size)
    API.executeAction(actionResizeToOriginalSize);
    API.executeAction(actionResizeToOriginalSize);
    expect(API.getElement(image).width).toBeCloseTo(800);
    expect(API.getElement(image).height).toBeCloseTo(400);
  });

  it("resizes a cropped image to the crop's natural pixel size", () => {
    const crop: ImageCrop = {
      x: 0,
      y: 0,
      width: 300,
      height: 150,
      naturalWidth: 800,
      naturalHeight: 400,
    };

    const image = API.createElement({
      type: "image",
      fileId: "file2",
      x: 0,
      y: 0,
      width: 60,
      height: 30,
    });
    API.setElements([image]);
    API.updateElement(image, { crop });
    API.setSelectedElements([API.getElement(image)]);

    API.executeAction(actionResizeToOriginalSize);

    const resized = API.getElement(image);
    expect(resized.width).toBeCloseTo(300);
    expect(resized.height).toBeCloseTo(150);
  });

  it("resizes multiple selected images each to their own natural size", () => {
    seedImageCache("fileA", 500, 500);
    seedImageCache("fileB", 640, 480);

    const imageA = API.createElement({
      type: "image",
      fileId: "fileA",
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });
    const imageB = API.createElement({
      type: "image",
      fileId: "fileB",
      x: 300,
      y: 0,
      width: 64,
      height: 48,
    });
    API.setElements([imageA, imageB]);
    API.setSelectedElements([imageA, imageB]);

    API.executeAction(actionResizeToOriginalSize);

    expect(API.getElement(imageA).width).toBeCloseTo(500);
    expect(API.getElement(imageA).height).toBeCloseTo(500);
    expect(API.getElement(imageB).width).toBeCloseTo(640);
    expect(API.getElement(imageB).height).toBeCloseTo(480);
  });

  it("stays visible but does nothing when already at its natural size", () => {
    seedImageCache("file3", 200, 100);

    const image = API.createElement({
      type: "image",
      fileId: "file3",
      width: 200,
      height: 100,
    });
    API.setElements([image]);
    API.setSelectedElements([image]);

    // still offered (discoverability), even though it's a no-op
    expect(
      actionResizeToOriginalSize.predicate!(
        h.elements,
        h.state,
        h.app.props,
        h.app,
      ),
    ).toBe(true);

    API.executeAction(actionResizeToOriginalSize);
    expect(API.getElement(image).width).toBeCloseTo(200);
    expect(API.getElement(image).height).toBeCloseTo(100);
  });

  it("is not available for non-image selections", () => {
    const rect = API.createElement({ type: "rectangle" });
    API.setElements([rect]);
    API.setSelectedElements([rect]);

    expect(
      actionResizeToOriginalSize.predicate!(
        h.elements,
        h.state,
        h.app.props,
        h.app,
      ),
    ).toBe(false);
  });

  it("is triggered by the Shift+O keyboard shortcut", () => {
    seedImageCache("file4", 800, 400);

    const image = API.createElement({
      type: "image",
      fileId: "file4",
      width: 200,
      height: 100,
    });
    API.setElements([image]);
    API.setSelectedElements([image]);

    Keyboard.withModifierKeys({ shift: true }, () => {
      Keyboard.codePress(CODES.O);
    });

    const resized = API.getElement(image);
    expect(resized.width).toBeCloseTo(800);
    expect(resized.height).toBeCloseTo(400);
  });
});
