import api from "@/utils/api";

const scrapeService = {
    // scraping
    async startScrape(params) {
        return api.post('/admin/scrape', null, { params });
    },

    // Mengambil riwayat scraping
    async getHistory(limit = 20) {
        return api.get('/admin/scrape/runs', { params: { limit } });
    },
    async getScrapeSettings() {
        return api.get('/admin/scrape/settings')
    },
    async updateScrapeSettings(body) {
        return api.put('/admin/scrape/settings', body)
    },
}

export default scrapeService;