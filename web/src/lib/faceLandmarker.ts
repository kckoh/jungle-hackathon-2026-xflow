import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

let landmarkerInstance: FaceLandmarker | null = null;
let currentMode: 'IMAGE' | 'VIDEO' = 'VIDEO';
let initPromise: Promise<FaceLandmarker> | null = null;

const WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export async function getFaceLandmarker(
  mode: 'IMAGE' | 'VIDEO',
): Promise<FaceLandmarker> {
  if (!initPromise) {
    initPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      const instance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: mode,
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
      currentMode = mode;
      landmarkerInstance = instance;
      return instance;
    })().catch(async () => {
      // Fallback to CPU delegate if WebGL/GPU delegate is unavailable
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      const instance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: mode,
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
      currentMode = mode;
      landmarkerInstance = instance;
      return instance;
    });
  }

  const instance = await initPromise;
  if (currentMode !== mode) {
    await instance.setOptions({ runningMode: mode });
    currentMode = mode;
  }
  return instance;
}

export function isLandmarkerReady(): boolean {
  return landmarkerInstance !== null;
}
