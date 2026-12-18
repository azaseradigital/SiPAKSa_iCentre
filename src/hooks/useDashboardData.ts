import { useState, useEffect } from 'react';

export interface PrayerTimes {
  Fajr: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface WeatherData {
  temp: number;
  condition: string;
  icon: string;
}

export const useDashboardData = () => {
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [hijriDate, setHijriDate] = useState<string>('');
  const [locationName, setLocationName] = useState<string>('Memuat lokasi...');
  const [loading, setLoading] = useState(true);

  const getHijriDate = (adj = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + adj);
    try {
      const parts = new Intl.DateTimeFormat('id-ID-u-ca-islamic-nu-latn', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      }).formatToParts(d);
      
      let day = 1, month = 1, year = 1447;
      parts.forEach(p => {
        if (p.type === 'day') day = parseInt(p.value);
        if (p.type === 'month') month = parseInt(p.value);
        if (p.type === 'year') year = parseInt(p.value);
      });
      const hijriMonths = ["", "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir", "Rajab", "Sya'ban", "Ramadhan", "Syawal", "Dzulqa'dah", "Dzulhijjah"];
      return `${day} ${hijriMonths[month] || month} ${year} H`;
    } catch (e) {
      return 'Format Hijriah Tidak Didukung';
    }
  };

  const fetchPrayerTimes = async (lat: number, lng: number) => {
    try {
      const ts = Math.floor(Date.now() / 1000);
      const res = await fetch(`https://api.aladhan.com/v1/timings/${ts}?latitude=${lat}&longitude=${lng}&method=20`);
      const data = await res.json();
      setPrayerTimes(data.data.timings);
    } catch (e) {
      console.error('Error fetching prayer times:', e);
    }
  };

  const fetchWeather = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weathercode&timezone=Asia%2FJakarta`);
      const data = await res.json();
      const code = data.current.weathercode;
      
      const WMO: Record<number, string> = {
        0: 'Cerah', 1: 'Cerah Berawan', 2: 'Berawan', 3: 'Mendung',
        45: 'Kabut', 48: 'Kabut rimbun', 51: 'Gerimis', 53: 'Gerimis',
        55: 'Gerimis Lebat', 61: 'Hujan Ringan', 63: 'Hujan', 65: 'Hujan Lebat',
        80: 'Hujan Lokal', 81: 'Hujan Deras', 82: 'Hujan Sangat Deras',
        95: 'Badai Petir', 96: 'Badai Petir', 99: 'Badai Petir'
      };

      setWeather({
        temp: Math.round(data.current.temperature_2m),
        condition: WMO[code] || 'Cerah',
        icon: code < 3 ? '☀️' : code < 50 ? '☁️' : '🌧️'
      });
    } catch (e) {
      console.error('Error fetching weather:', e);
    }
  };

  const fetchLocationName = async (lat: number, lng: number) => {
    // Data Lokasi Akurat dari Monica
    const LOCATIONS = [
      { name: "Ponpes IC At Tauhid (Ikhwan)", lat: -2.1215256, lng: 106.0636576 },
      { name: "SDITA At Tauhid (Akhwat)", lat: -2.0928575, lng: 106.1032381 },
    ];
    
    // Cek radius area (sekitar 800m)
    const detected = LOCATIONS.find(loc => 
      Math.abs(lat - loc.lat) < 0.008 && Math.abs(lng - loc.lng) < 0.008
    );
    
    if (detected) {
      setLocationName(detected.name);
      return;
    }

    try {
      // Menggunakan domain baru api-bdc.io untuk menghindari redirect CORS
      const res = await fetch(`https://api-bdc.io/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=id`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      setLocationName(data.city || data.locality || data.principalSubdivision || "Lokasi tidak dikenal");
    } catch (e) {
      console.error('Error fetching location name:', e);
      setLocationName("Bangka Belitung"); // Fallback
    }
  };

  useEffect(() => {
    setHijriDate(getHijriDate());
    
    // Default location: Ponpes IC At Tauhid (Pangkalpinang)
    const DEFAULT_LAT = -2.1215256;
    const DEFAULT_LNG = 106.0636576;

    const loadAll = async (lat: number, lng: number) => {
      setLoading(true);
      await Promise.all([
        fetchPrayerTimes(lat, lng),
        fetchWeather(lat, lng),
        fetchLocationName(lat, lng)
      ]);
      setLoading(false);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Success: Use User's coordinates
          loadAll(position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          // Error/Denied: Use Default coordinates
          console.warn('Geolocation denied or failed, using default location:', error.message);
          loadAll(DEFAULT_LAT, DEFAULT_LNG);
        },
        { timeout: 10000 }
      );
    } else {
      // Not supported: Use Default coordinates
      loadAll(DEFAULT_LAT, DEFAULT_LNG);
    }
  }, []);

  return { prayerTimes, weather, hijriDate, locationName, loading };
};
