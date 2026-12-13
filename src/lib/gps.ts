export interface GpsCoords {
  lat: number;
  lng: number;
  accuracy: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function requestCurrentPosition(): Promise<GpsCoords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("इस डिवाइस पर GPS / लोकेशन सपोर्ट उपलब्ध नहीं है।"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              "कृपया ब्राउज़र में लोकेशन (GPS) अनुमति चालू करें, तभी हाजिरी लगेगी।"
            )
          );
          return;
        }
        if (err.code === err.TIMEOUT) {
          reject(new Error("GPS लोकेशन मिलने में समय लग रहा है। पुनः प्रयास करें।"));
          return;
        }
        reject(new Error("GPS लोकेशन प्राप्त नहीं हो सकी।"));
      },
      {
        enableHighAccuracy: true,
        timeout: 12_000,
        maximumAge: 15_000,
      }
    );
  });
}
