// On-device text recognition (Google ML Kit, bundled model — works offline). Android only.
import { requireOptionalNativeModule } from "expo";

type Native = { recognize(uri: string): Promise<string[]> };

// null in Expo Go / web — callers then skip auto-read and the attendant types the number.
const PlateOcr = requireOptionalNativeModule<Native>("PlateOcr");
export default PlateOcr;
