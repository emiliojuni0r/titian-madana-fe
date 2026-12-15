export const DAYS_OF_WEEK = [
    { label: "Min", full: "Minggu", value: "0" },
    { label: "Sen", full: "Senin", value: "1" },
    { label: "Sel", full: "Selasa", value: "2" },
    { label: "Rab", full: "Rabu", value: "3" },
    { label: "Kam", full: "Kamis", value: "4" },
    { label: "Jum", full: "Jumat", value: "5" },
    { label: "Sab", full: "Sabtu", value: "6" },
];

// Mengubah pilihan UI menjadi string Cron (5 bagian: m h dom mon dow)
export function buildCronString({ frequency, intervalHours, hour, minute, days }) {
    const min = Number(minute) || 0;
    const hr = Number(hour) || 0;

    if (frequency === "hourly") {
        // Contoh: "0 */6 * * *" (Setiap 6 jam di menit ke-0)
        return `${min} */${intervalHours || 6} * * *`;
    }

    if (frequency === "weekly" && days.length > 0 && days.length < 7) {
        // Contoh: "30 8 * * 1,3,5" (Senin, Rabu, Jumat jam 08:30)
        const sortedDays = [...days].sort((a, b) => Number(a) - Number(b)).join(",");
        return `${min} ${hr} * * ${sortedDays}`;
    }

    // Default 'daily' (Setiap hari jam tertentu): "0 0 * * *"
    return `${min} ${hr} * * *`;
}

// Membaca string Cron dari API agar UI otomatis menyesuaikan saat halaman dimuat
export function parseCronString(cronStr) {
    const defaultState = {
        frequency: "daily",
        intervalHours: 6,
        hour: 0,
        minute: 0,
        days: ["1", "2", "3", "4", "5"], // Default Senin - Jumat jika pindah ke mode mingguan
        isCustom: false,
    };

    if (!cronStr || typeof cronStr !== "string") return defaultState;

    const parts = cronStr.trim().split(/\s+/);
    if (parts.length !== 5) return { ...defaultState, isCustom: true };

    const [min, hr, dom, mon, dow] = parts;

    // Jika day-of-month atau month spesifik (bukan *), lempar ke mode custom
    if (dom !== "*" || mon !== "*" || isNaN(Number(min))) {
        return { ...defaultState, isCustom: true };
    }

    // Cek pola per-jam: "0 */6 * * *"
    if (hr.startsWith("*/") && dow === "*") {
        const interval = Number(hr.replace("*/", ""));
        if (!isNaN(interval)) {
            return {
                ...defaultState,
                frequency: "hourly",
                intervalHours: interval,
                minute: Number(min),
            };
        }
    }

    // Cek pola jam spesifik (harian atau mingguan)
    if (!isNaN(Number(hr))) {
        if (dow === "*") {
            return {
                ...defaultState,
                frequency: "daily",
                hour: Number(hr),
                minute: Number(min),
            };
        }

        // Pola hari tertentu: misal "1,3,5"
        const dayList = dow.split(",").filter((d) => ["0", "1", "2", "3", "4", "5", "6"].includes(d));
        if (dayList.length > 0) {
            return {
                ...defaultState,
                frequency: "weekly",
                hour: Number(hr),
                minute: Number(min),
                days: dayList,
            };
        }
    }

    return { ...defaultState, isCustom: true };
}