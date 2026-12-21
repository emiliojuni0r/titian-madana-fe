import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/sidebar/site-header";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { RefreshCw, Play, AlertCircle, CheckCircle2, Settings, Clock, Save } from "lucide-react";
import scrapeService from "./scrapeService";
import { DAYS_OF_WEEK, buildCronString, parseCronString } from "./cronHelper";

export default function Scrape() {
    // Tab navigasi di kolom kiri: 'manual' atau 'settings'
    const [activeTab, setActiveTab] = useState("manual");

    // 1. State untuk Scraping Manual
    const [formData, setFormData] = useState({
        tahun: new Date().getFullYear(),
        tender: true,
        nontender: true,
        detail: false,
        limit: 10
    });
    const [isScraping, setIsScraping] = useState(false);
    const [lastResult, setLastResult] = useState(null);
    const [manualError, setManualError] = useState(null);

    // 2. State untuk Pengaturan & Jadwal Otomatis (GET & PUT /admin/scrape/settings)
    const [settings, setSettings] = useState({
        mode: "manual",
        cron: "0 */6 * * *",
        timezone: "Asia/Jakarta",
        tahun: new Date().getFullYear(),
        tender: true,
        nontender: true,
        detail: true,
        limit: 50,
        filter_wilayah: "",
        // Info read-only dari response GET
        updated_at: null,
        updated_by: null,
        next_run_at: null,
        scheduler_running: false,
    });
    const [loadingSettings, setLoadingSettings] = useState(false);
    const [savingSettings, setSavingSettings] = useState(false);
    const [settingsSuccess, setSettingsSuccess] = useState(null);
    const [settingsError, setSettingsError] = useState(null);

    // 3. State untuk Riwayat Scraping
    const [history, setHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);

    // Fetch riwayat dan pengaturan saat komponen dimuat
    useEffect(() => {
        fetchHistory();
        fetchSettings();
    }, []);

    const fetchHistory = async () => {
        setLoadingHistory(true);
        try {
            const response = await scrapeService.getHistory(20);
            setHistory(response.data || []);
        } catch (err) {
            console.error("Gagal mengambil riwayat:", err);
        } finally {
            setLoadingHistory(false);
        }
    };


    // State visual untuk Cron Builder
    const [cronConfig, setCronConfig] = useState({
        frequency: "hourly", // 'hourly' | 'daily' | 'weekly' | 'custom'
        intervalHours: 6,
        hour: 0,
        minute: 0,
        days: ["1", "2", "3", "4", "5"],
    });

    // Update fetchSettings agar mem-parsing cron dari server ke UI
    const fetchSettings = async () => {
        setLoadingSettings(true);
        try {
            const response = await scrapeService.getScrapeSettings();
            if (response.data) {
                const loadedCron = response.data.cron || "0 */6 * * *";
                setSettings((prev) => ({
                    ...prev,
                    ...response.data,
                    tahun: response.data.tahun || new Date().getFullYear(),
                    limit: response.data.limit || 50,
                    cron: loadedCron,
                    timezone: response.data.timezone || "Asia/Jakarta",
                }));

                // Sinkronkan UI Cron Builder dengan data dari API
                const parsed = parseCronString(loadedCron);
                setCronConfig({
                    frequency: parsed.isCustom ? "custom" : parsed.frequency,
                    intervalHours: parsed.intervalHours,
                    hour: parsed.hour,
                    minute: parsed.minute,
                    days: parsed.days,
                });
            }
        } catch (err) {
            console.error("Gagal mengambil pengaturan scrape:", err);
        } finally {
            setLoadingSettings(false);
        }
    };

    // Handler perubahan pada Visual Cron Builder
    const updateCronBuilder = (updates) => {
        const nextConfig = { ...cronConfig, ...updates };
        setCronConfig(nextConfig);

        // Jika bukan mode custom manual, rakit string cron otomatis
        if (nextConfig.frequency !== "custom") {
            const generatedCron = buildCronString(nextConfig);
            setSettings((prev) => ({ ...prev, cron: generatedCron }));
        }
    };

    // Toggle pilihan hari (Senin - Minggu)
    const toggleDay = (dayValue) => {
        const exists = cronConfig.days.includes(dayValue);
        // Cegah uncheck semua hari (minimal 1 hari terpilih)
        if (exists && cronConfig.days.length === 1) return;

        const nextDays = exists
            ? cronConfig.days.filter((d) => d !== dayValue)
            : [...cronConfig.days, dayValue];

        updateCronBuilder({ days: nextDays });
    };

    // Handler Form Manual
    const handleManualChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData({
            ...formData,
            [name]: type === "checkbox" ? checked : type === "number" ? Number(value) : value
        });
    };

    const handleStartScrape = async (e) => {
        e.preventDefault();
        setIsScraping(true);
        setLastResult(null);
        setManualError(null);

        try {
            const response = await scrapeService.startScrape(formData);
            if (response.status === 200) {
                setLastResult(response.data);
                fetchHistory();
            }
        } catch (err) {
            console.error(err);
            setManualError(err.response?.data?.error || err.response?.data?.detail || "Terjadi kesalahan saat memulai scraping.");
        } finally {
            setIsScraping(false);
        }
    };

    // Handler Form Settings
    const handleSettingsChange = (e) => {
        const { name, value, type, checked } = e.target;
        setSettings((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : type === "number" ? Number(value) : value
        }));
    };

    const handleSaveSettings = async (e) => {
        e.preventDefault();
        setSavingSettings(true);
        setSettingsSuccess(null);
        setSettingsError(null);

        // Siapkan payload persis sesuai spesifikasi PUT /admin/scrape/settings
        const payload = {
            mode: settings.mode,
            cron: settings.cron,
            timezone: settings.timezone,
            tahun: Number(settings.tahun),
            tender: Boolean(settings.tender),
            nontender: Boolean(settings.nontender),
            detail: Boolean(settings.detail),
            limit: Number(settings.limit),
            filter_wilayah: settings.filter_wilayah || "",
        };

        try {
            const response = await scrapeService.updateScrapeSettings(payload);
            if (response.status === 200) {
                // Perbarui state dengan response terbaru (termasuk next_run_at & scheduler_running)
                setSettings((prev) => ({ ...prev, ...response.data }));
                setSettingsSuccess("Pengaturan dan jadwal scraping berhasil diterapkan.");
            }
        } catch (err) {
            console.error(err);
            setSettingsError(err.response?.data?.detail || err.response?.data?.error || "Gagal menyimpan pengaturan scraping.");
        } finally {
            setSavingSettings(false);
        }
    };

    return (
        <>
            <SiteHeader breadcrumbs={[{ label: "Admin" }, { label: "Scraping & Jadwal" }]} />

            <div className="px-3 py-2.5 min-h-screen">
                {/* Banner Status Scheduler */}
                <div className="mb-4 bg-white rounded-lg px-5 py-3 shadow-sm border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                        <span className={`h-2.5 w-2.5 rounded-full ${settings.scheduler_running && settings.next_run_at ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`} />
                        <div>
                            <p className="text-sm font-semibold">
                                Status Scheduler:{" "}
                                <span className={settings.scheduler_running && settings.next_run_at ? "text-emerald-600" : "text-gray-600"}>
                                    {settings.scheduler_running && settings.next_run_at ? "Aktif (Auto)" : "Nonaktif (Manual)"}
                                </span>
                            </p>
                            {settings.updated_by && (
                                <p className="text-xs text-gray-500">
                                    Terakhir diubah oleh <span className="font-medium">{settings.updated_by}</span>
                                    {settings.updated_at ? ` pada ${new Date(settings.updated_at).toLocaleString("id-ID")}` : ""}
                                </p>
                            )}
                        </div>
                    </div>

                    {settings.scheduler_running && settings.next_run_at && (
                        <div className="flex items-center gap-1.5 text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-md border border-blue-100">
                            <Clock size={14} />
                            <span>Jadwal berikutnya: <strong>{new Date(settings.next_run_at).toLocaleString("id-ID")}</strong></span>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

                    {/* Kolom Kiri: Tab Manual & Pengaturan Jadwal */}
                    <div className="lg:col-span-1 bg-white rounded-lg p-5 shadow-sm h-fit">
                        {/* Tab Switcher */}
                        <div className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-md mb-5">
                            <button
                                type="button"
                                onClick={() => setActiveTab("manual")}
                                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded transition-colors ${activeTab === "manual" ? "bg-white text-blue-600 shadow-xs" : "text-gray-600 hover:text-gray-900"
                                    }`}
                            >
                                <Play size={14} /> Eksekusi Manual
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab("settings")}
                                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded transition-colors ${activeTab === "settings" ? "bg-white text-blue-600 shadow-xs" : "text-gray-600 hover:text-gray-900"
                                    }`}
                            >
                                <Settings size={14} /> Pengaturan Auto
                            </button>
                        </div>

                        {/* TAB 1: EKSEKUSI MANUAL */}
                        {activeTab === "manual" && (
                            <form onSubmit={handleStartScrape} className="flex flex-col gap-4">
                                <Field>
                                    <FieldLabel htmlFor="tahun">Tahun Anggaran</FieldLabel>
                                    <Input
                                        id="tahun" name="tahun" type="number"
                                        value={formData.tahun} onChange={handleManualChange} required
                                    />
                                </Field>

                                <Field>
                                    <FieldLabel htmlFor="limit">Limit (Maksimal data)</FieldLabel>
                                    <Input
                                        id="limit" name="limit" type="number" min="1"
                                        value={formData.limit} onChange={handleManualChange} required
                                    />
                                </Field>

                                <div className="flex flex-col gap-2 p-3 bg-gray-50 border rounded-md">
                                    <span className="text-sm font-medium">Opsi Target</span>
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="checkbox" name="tender" className="w-4 h-4 rounded border-gray-300"
                                            checked={formData.tender} onChange={handleManualChange}
                                        />
                                        Scrape Tender
                                    </label>
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="checkbox" name="nontender" className="w-4 h-4 rounded border-gray-300"
                                            checked={formData.nontender} onChange={handleManualChange}
                                        />
                                        Scrape Non-Tender
                                    </label>
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="checkbox" name="detail" className="w-4 h-4 rounded border-gray-300"
                                            checked={formData.detail} onChange={handleManualChange}
                                        />
                                        Ambil Detail Pemenang
                                    </label>
                                </div>

                                <Button type="submit" disabled={isScraping} className="mt-1 flex gap-2">
                                    {isScraping ? (
                                        <><RefreshCw size={16} className="animate-spin" /> Memproses...</>
                                    ) : (
                                        <><Play size={16} /> Mulai Scraping</>
                                    )}
                                </Button>

                                {lastResult && (
                                    <div className="p-3 bg-green-50 border border-green-200 rounded-md text-sm">
                                        <div className="flex items-center gap-2 text-green-700 font-bold mb-1">
                                            <CheckCircle2 size={16} /> Scraping Selesai
                                        </div>
                                        <ul className="list-disc list-inside text-green-800">
                                            <li>Ditemukan: {lastResult.records_found} data</li>
                                            <li>Data Baru: {lastResult.records_new} data</li>
                                            <li>Diperbarui: {lastResult.records_updated} data</li>
                                        </ul>
                                    </div>
                                )}

                                {manualError && (
                                    <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700 flex items-start gap-2">
                                        <AlertCircle size={16} className="mt-0.5 shrink-0" />
                                        <span>{manualError}</span>
                                    </div>
                                )}
                            </form>
                        )}

                        {/* TAB 2: PENGATURAN & SCHEDULER (GET / PUT /admin/scrape/settings) */}
                        {activeTab === "settings" && (
                            <form onSubmit={handleSaveSettings} className="flex flex-col gap-3.5">
                                {loadingSettings ? (
                                    <p className="text-sm text-gray-500 text-center py-6">Memuat pengaturan...</p>
                                ) : (
                                    <>
                                        <Field>
                                            <FieldLabel htmlFor="mode">Mode Scraping</FieldLabel>
                                            <NativeSelect id="mode" name="mode" value={settings.mode} onChange={handleSettingsChange}>
                                                <NativeSelectOption value="manual">Manual (Scheduler Mati)</NativeSelectOption>
                                                <NativeSelectOption value="auto">Auto (Berkala via Cron)</NativeSelectOption>
                                            </NativeSelect>
                                        </Field>

                                        {/* Tampilkan input Cron & Timezone saat mode Auto */}
                                        {settings.mode === "auto" && (
                                            <div className="flex flex-col gap-3 p-3.5 bg-blue-50/60 border border-blue-100 rounded-md">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {/* Pilih Frekuensi */}
                                                    <Field>
                                                        <FieldLabel htmlFor="cron-freq">Frekuensi Jadwal</FieldLabel>
                                                        <NativeSelect
                                                            id="cron-freq"
                                                            value={cronConfig.frequency}
                                                            onChange={(e) => updateCronBuilder({ frequency: e.target.value })}
                                                        >
                                                            <NativeSelectOption value="hourly">Setiap Beberapa Jam</NativeSelectOption>
                                                            <NativeSelectOption value="daily">Setiap Hari (Jam Tertentu)</NativeSelectOption>
                                                            <NativeSelectOption value="weekly">Hari Tertentu (Mingguan)</NativeSelectOption>
                                                            <NativeSelectOption value="custom">Custom Cron (Manual)</NativeSelectOption>
                                                        </NativeSelect>
                                                    </Field>

                                                    {/* Pilih Timezone */}
                                                    <Field>
                                                        <FieldLabel htmlFor="timezone">Timezone</FieldLabel>
                                                        <NativeSelect id="timezone" name="timezone" value={settings.timezone} onChange={handleSettingsChange}>
                                                            <NativeSelectOption value="Asia/Jakarta">Asia/Jakarta (WIB)</NativeSelectOption>
                                                            <NativeSelectOption value="Asia/Makassar">Asia/Makassar (WITA)</NativeSelectOption>
                                                            <NativeSelectOption value="Asia/Jayapura">Asia/Jayapura (WIT)</NativeSelectOption>
                                                            <NativeSelectOption value="UTC">UTC</NativeSelectOption>
                                                        </NativeSelect>
                                                    </Field>
                                                </div>

                                                {/* OPSI A: Jika pilih "Setiap Beberapa Jam" */}
                                                {cronConfig.frequency === "hourly" && (
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <Field>
                                                            <FieldLabel htmlFor="interval-hours">Interval Jam</FieldLabel>
                                                            <NativeSelect
                                                                id="interval-hours"
                                                                value={cronConfig.intervalHours}
                                                                onChange={(e) => updateCronBuilder({ intervalHours: Number(e.target.value) })}
                                                            >
                                                                <NativeSelectOption value={1}>Tiap 1 Jam</NativeSelectOption>
                                                                <NativeSelectOption value={2}>Tiap 2 Jam</NativeSelectOption>
                                                                <NativeSelectOption value={3}>Tiap 3 Jam</NativeSelectOption>
                                                                <NativeSelectOption value={4}>Tiap 4 Jam</NativeSelectOption>
                                                                <NativeSelectOption value={6}>Tiap 6 Jam</NativeSelectOption>
                                                                <NativeSelectOption value={8}>Tiap 8 Jam</NativeSelectOption>
                                                                <NativeSelectOption value={12}>Tiap 12 Jam</NativeSelectOption>
                                                            </NativeSelect>
                                                        </Field>

                                                        <Field>
                                                            <FieldLabel htmlFor="hourly-minute">Pada Menit ke-</FieldLabel>
                                                            <NativeSelect
                                                                id="hourly-minute"
                                                                value={cronConfig.minute}
                                                                onChange={(e) => updateCronBuilder({ minute: Number(e.target.value) })}
                                                            >
                                                                <NativeSelectOption value={0}>:00 (Tepat)</NativeSelectOption>
                                                                <NativeSelectOption value={15}>:15</NativeSelectOption>
                                                                <NativeSelectOption value={30}>:30</NativeSelectOption>
                                                                <NativeSelectOption value={45}>:45</NativeSelectOption>
                                                            </NativeSelect>
                                                        </Field>
                                                    </div>
                                                )}

                                                {/* OPSI B: Jika pilih "Hari Tertentu", tampilkan pill pilih hari */}
                                                {cronConfig.frequency === "weekly" && (
                                                    <Field>
                                                        <FieldLabel>Pilih Hari</FieldLabel>
                                                        <div className="flex flex-wrap gap-1.5 mt-1">
                                                            {DAYS_OF_WEEK.map((day) => {
                                                                const isSelected = cronConfig.days.includes(day.value);
                                                                return (
                                                                    <button
                                                                        key={day.value}
                                                                        type="button"
                                                                        onClick={() => toggleDay(day.value)}
                                                                        title={day.full}
                                                                        className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors ${isSelected
                                                                            ? "bg-blue-600 text-white border-blue-600"
                                                                            : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                                                                            }`}
                                                                    >
                                                                        {day.label}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </Field>
                                                )}

                                                {/* OPSI C: Pilih Jam & Menit (Untuk Harian dan Hari Tertentu) */}
                                                {(cronConfig.frequency === "daily" || cronConfig.frequency === "weekly") && (
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <Field>
                                                            <FieldLabel htmlFor="cron-hour">Jam Eksekusi</FieldLabel>
                                                            <NativeSelect
                                                                id="cron-hour"
                                                                value={cronConfig.hour}
                                                                onChange={(e) => updateCronBuilder({ hour: Number(e.target.value) })}
                                                            >
                                                                {Array.from({ length: 24 }, (_, i) => (
                                                                    <NativeSelectOption key={i} value={i}>
                                                                        {String(i).padStart(2, "0")}:00
                                                                    </NativeSelectOption>
                                                                ))}
                                                            </NativeSelect>
                                                        </Field>

                                                        <Field>
                                                            <FieldLabel htmlFor="cron-minute">Menit</FieldLabel>
                                                            <NativeSelect
                                                                id="cron-minute"
                                                                value={cronConfig.minute}
                                                                onChange={(e) => updateCronBuilder({ minute: Number(e.target.value) })}
                                                            >
                                                                {[0, 5, 10, 15, 20, 30, 45].map((m) => (
                                                                    <NativeSelectOption key={m} value={m}>
                                                                        Menit {String(m).padStart(2, "0")}
                                                                    </NativeSelectOption>
                                                                ))}
                                                            </NativeSelect>
                                                        </Field>
                                                    </div>
                                                )}

                                                {/* OPSI D: Custom Input Manual jika admin butuh ekspresi spesifik */}
                                                {cronConfig.frequency === "custom" && (
                                                    <Field>
                                                        <FieldLabel htmlFor="cron">Ekspresi Cron Manual</FieldLabel>
                                                        <Input
                                                            id="cron"
                                                            name="cron"
                                                            type="text"
                                                            placeholder="0 */6 * * *"
                                                            value={settings.cron}
                                                            onChange={handleSettingsChange}
                                                            required
                                                        />
                                                    </Field>
                                                )}

                                                {/* Preview hasil Cron yang akan dikirim ke backend */}
                                                {/* <div className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded border text-gray-600">
                                                    <span>Format Cron aktif:</span>
                                                    <code className="font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                                                        {settings.cron}
                                                    </code>
                                                </div> */}
                                            </div>
                                        )}

                                        <div className="grid grid-cols-2 gap-3">
                                            <Field>
                                                <FieldLabel htmlFor="set-tahun">Tahun Default</FieldLabel>
                                                <Input
                                                    id="set-tahun" name="tahun" type="number"
                                                    value={settings.tahun} onChange={handleSettingsChange} required
                                                />
                                            </Field>

                                            <Field>
                                                <FieldLabel htmlFor="set-limit">Limit Default</FieldLabel>
                                                <Input
                                                    id="set-limit" name="limit" type="number" min="1"
                                                    value={settings.limit} onChange={handleSettingsChange} required
                                                />
                                            </Field>
                                        </div>

                                        {/* <Field>
                                            <FieldLabel htmlFor="filter_wilayah">Filter Wilayah (Opsional)</FieldLabel>
                                            <Input 
                                                id="filter_wilayah" name="filter_wilayah" type="text"
                                                placeholder=""
                                                value={settings.filter_wilayah} onChange={handleSettingsChange} 
                                            />
                                        </Field> */}

                                        <div className="flex flex-col gap-2 p-3 bg-gray-50 border rounded-md">
                                            <span className="text-sm font-medium">Target Default</span>
                                            <label className="flex items-center gap-2 text-sm cursor-pointer">
                                                <input
                                                    type="checkbox" name="tender" className="w-4 h-4 rounded border-gray-300"
                                                    checked={settings.tender} onChange={handleSettingsChange}
                                                />
                                                Tender
                                            </label>
                                            <label className="flex items-center gap-2 text-sm cursor-pointer">
                                                <input
                                                    type="checkbox" name="nontender" className="w-4 h-4 rounded border-gray-300"
                                                    checked={settings.nontender} onChange={handleSettingsChange}
                                                />
                                                Non-Tender
                                            </label>
                                            <label className="flex items-center gap-2 text-sm cursor-pointer">
                                                <input
                                                    type="checkbox" name="detail" className="w-4 h-4 rounded border-gray-300"
                                                    checked={settings.detail} onChange={handleSettingsChange}
                                                />
                                                Detail Pemenang
                                            </label>
                                        </div>

                                        <Button type="submit" disabled={savingSettings} className="mt-1 flex gap-2">
                                            {savingSettings ? (
                                                <><RefreshCw size={16} className="animate-spin" /> Menyimpan...</>
                                            ) : (
                                                <><Save size={16} /> Terapkan Pengaturan</>
                                            )}
                                        </Button>

                                        {settingsSuccess && (
                                            <div className="p-3 bg-green-50 border border-green-200 rounded-md text-xs text-green-700 flex items-start gap-2">
                                                <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                                                <span>{settingsSuccess}</span>
                                            </div>
                                        )}

                                        {settingsError && (
                                            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-start gap-2">
                                                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                                                <span>{settingsError}</span>
                                            </div>
                                        )}
                                    </>
                                )}
                            </form>
                        )}
                    </div>

                    {/* Kolom Kanan: Tabel Riwayat */}
                    <div className="lg:col-span-2 bg-white rounded-lg p-5 shadow-sm">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-bold">Riwayat Scraping</h2>
                            <Button variant="outline" size="sm" onClick={fetchHistory} disabled={loadingHistory}>
                                <RefreshCw size={14} className={`mr-2 ${loadingHistory ? 'animate-spin' : ''}`} />
                                Refresh
                            </Button>
                        </div>

                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Waktu Selesai</TableHead>
                                        <TableHead>Target</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Hasil</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loadingHistory ? (
                                        <TableRow>
                                            <TableCell colSpan={4} className="text-center py-8 text-gray-500">Memuat riwayat...</TableCell>
                                        </TableRow>
                                    ) : history.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={4} className="text-center py-8 text-gray-500">Belum ada riwayat scraping.</TableCell>
                                        </TableRow>
                                    ) : (
                                        history.map((item, idx) => (
                                            <TableRow key={item.id || idx}>
                                                <TableCell className="text-sm whitespace-nowrap">
                                                    {item.finished_at ? new Date(item.finished_at).toLocaleString('id-ID') : '-'}
                                                </TableCell>
                                                <TableCell className="text-sm">
                                                    Tahun: {item.tahun} <br />
                                                    <span className="text-gray-500 capitalize">{item.jenis_paket || "Semua"}</span>
                                                </TableCell>
                                                <TableCell>
                                                    {item.status === 'success' || item.status === 'completed' ? (
                                                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded-md text-xs font-medium">Sukses</span>
                                                    ) : item.status === 'failed' || item.error ? (
                                                        <span className="px-2 py-1 bg-red-100 text-red-700 rounded-md text-xs font-medium">Gagal</span>
                                                    ) : (
                                                        <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-md text-xs font-medium capitalize">{item.status || "Unknown"}</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-xs">
                                                    {item.error ? (
                                                        <span className="text-red-600 line-clamp-2" title={item.error}>{item.error}</span>
                                                    ) : (
                                                        <div className="flex flex-col gap-0.5 text-gray-600">
                                                            <span>Found: {item.records_found}</span>
                                                            <span>New: {item.records_new}</span>
                                                            <span>Updated: {item.records_updated}</span>
                                                        </div>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>

                </div>
            </div>
        </>
    );
}