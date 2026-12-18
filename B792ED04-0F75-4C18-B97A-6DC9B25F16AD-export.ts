import { database } from "@/lib/firebase";
import { get, ref, remove, set } from "firebase/database";
import type { NfcStudent } from "@/lib/nfcStudents";

type FaceApiModule = typeof import("@vladmandic/face-api");

let faceapiPromise: Promise<FaceApiModule> | null = null;

function getFaceApi(): Promise<FaceApiModule> {
    if (!faceapiPromise) {
        faceapiPromise = import("@vladmandic/face-api");
    }
    return faceapiPromise;
}

export const MODELS_URL = "/models";
export const FACE_MATCH_THRESHOLD = 0.55;
const MAX_CAPTURES = 3;

export interface FaceEntry {
    key: string;
    nama: string;
    nisn?: string;
    jenjang: string;
    kelas?: string;
    guruHalaqah?: string;
    institution?: string;
    descriptor: number[];
    descriptors?: number[][];
    registeredAt: string;
}

const FACE_REGISTRY_PATH = "faceRegistry";

let modelsReady: Promise<void> | null = null;
let registryCache: Map<string, FaceEntry> | null = null;
let registryPromise: Promise<Map<string, FaceEntry>> | null = null;

export function ensureModelsLoaded(): Promise<void> {
    if (!modelsReady) {
        modelsReady = (async () => {
            const faceapi = await getFaceApi();
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL),
                faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
                faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
            ]);
        })().catch((err) => {
            modelsReady = null;
            throw err;
        });
    }
    return modelsReady;
}

export function euclideanDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
        const d = a[i] - b[i];
        sum += d * d;
    }
    return Math.sqrt(sum);
}

export async function getFaceDescriptor(
    input: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<Float32Array | null> {
    const faceapi = await getFaceApi();
    await ensureModelsLoaded();
    const result = await faceapi
        .detectSingleFace(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 416 }))
        .withFaceLandmarks()
        .withFaceDescriptor();
    return result?.descriptor ?? null;
}

export async function getFaceDescriptors(
    input: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<Float32Array[]> {
    const faceapi = await getFaceApi();
    await ensureModelsLoaded();
    const results = await faceapi
        .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 416 }))
        .withFaceLandmarks()
        .withFaceDescriptors();
    return results.map((r) => r.descriptor);
}

export async function loadFaceRegistry(): Promise<Map<string, FaceEntry>> {
    if (registryCache) return registryCache;

    if (!registryPromise) {
        registryPromise = get(ref(database, FACE_REGISTRY_PATH))
            .then((snap) => {
                const map = new Map<string, FaceEntry>();
                const val = snap.val();
                if (val && typeof val === "object") {
                    Object.entries(val as Record<string, unknown>).forEach(([key, raw]) => {
                        const entry = raw as FaceEntry | null;
                        if (entry) {
                            // Backward compat: if descriptors exists, use it; otherwise wrap descriptor in array
                            const descriptors = entry.descriptors && Array.isArray(entry.descriptors) && entry.descriptors.length > 0
                                ? entry.descriptors
                                : entry.descriptor && Array.isArray(entry.descriptor)
                                    ? [entry.descriptor]
                                    : [];
                            if (descriptors.length > 0) {
                                map.set(key, { ...entry, key, descriptors });
                            }
                        }
                    });
                }
                registryCache = map;
                return map;
            })
            .finally(() => {
                registryPromise = null;
            });
    }

    return registryPromise;
}

export async function refreshFaceRegistry(): Promise<Map<string, FaceEntry>> {
    registryCache = null;
    return loadFaceRegistry();
}

export interface FaceMatch {
    entry: FaceEntry;
    student: NfcStudent;
    distance: number;
}

export async function findStudentByFace(
    descriptor: Float32Array,
    threshold = FACE_MATCH_THRESHOLD
): Promise<FaceMatch | null> {
    const registry = await loadFaceRegistry();
    let bestDist = Infinity;
    let bestEntry: FaceEntry | null = null;

    for (const entry of registry.values()) {
        const descriptors = entry.descriptors ?? [entry.descriptor];
        // Compare against all descriptors for this entry, take the minimum distance
        for (const desc of descriptors) {
            if (!desc || desc.length === 0) continue;
            const dist = euclideanDistance(descriptor, desc);
            if (dist < bestDist) {
                bestDist = dist;
                bestEntry = entry;
            }
        }
    }

    if (!bestEntry || bestDist > threshold) return null;
    return { entry: bestEntry, student: toNfcStudent(bestEntry), distance: bestDist };
}

export function toNfcStudent(entry: FaceEntry): NfcStudent {
    return {
        nfcUid: "",
        nama: entry.nama,
        guruHalaqah: entry.guruHalaqah,
        namaHalaqah: entry.guruHalaqah,
        kelas: entry.kelas,
        institution: entry.institution,
    };
}

export function entryKey(nama: string, jenjang: string, nisn?: string): string {
    if (nisn && nisn.trim()) {
        return `${jenjang}__${nisn.trim()}`;
    }
    return `${jenjang}__${nama.trim().toLowerCase().replace(/\s+/g, "_")}`;
}

export function hasFaceEntryByNisn(nisn: string, jenjang: string): boolean {
    if (!registryCache) return false;
    const key = `${jenjang}__${nisn.trim()}`;
    return registryCache.has(key);
}

export function getExistingFaceEntry(nisn: string, jenjang: string): FaceEntry | null {
    if (!registryCache) return null;
    const key = `${jenjang}__${nisn.trim()}`;
    return registryCache.get(key) ?? null;
}

export async function saveFaceEntry(entry: Omit<FaceEntry, "key" | "registeredAt">): Promise<string> {
    const key = entryKey(entry.nama, entry.jenjang, entry.nisn);
    const full: FaceEntry = {
        ...entry,
        key,
        registeredAt: new Date().toISOString(),
    };

    const dataToSave: Record<string, unknown> = {
        nama: full.nama,
        nisn: full.nisn || "",
        jenjang: full.jenjang,
        kelas: full.kelas || "",
        guruHalaqah: full.guruHalaqah || "",
        institution: full.institution || "",
        registeredAt: full.registeredAt,
    };

    // Save descriptors (multi-capture array)
    if (entry.descriptors && entry.descriptors.length > 0) {
        dataToSave.descriptors = entry.descriptors.map((d) => Array.from(d));
        // Also save first descriptor as primary for backward compat
        dataToSave.descriptor = Array.from(entry.descriptors[0]);
    } else {
        // Single descriptor fallback
        dataToSave.descriptor = Array.from(full.descriptor);
        dataToSave.descriptors = [Array.from(full.descriptor)];
    }

    await set(ref(database, `${FACE_REGISTRY_PATH}/${key}`), dataToSave);
    await refreshFaceRegistry();
    return key;
}

export async function deleteFaceEntry(key: string): Promise<void> {
    await remove(ref(database, `${FACE_REGISTRY_PATH}/${key}`));
    await refreshFaceRegistry();
}

export function isFaceApiSupported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export { MAX_CAPTURES };
