import type { VehicleServicePack } from "./schema";
import { BMW_M340I_2023_PACK } from "./bmwM340i2023";
import { FORD_MUSTANG_GT_2023_PACK } from "./fordMustangGt2023";

/** Every car the service bay knows. Packs never import or extend each other. */
export const VEHICLE_PACKS: readonly VehicleServicePack[] = [BMW_M340I_2023_PACK, FORD_MUSTANG_GT_2023_PACK];
