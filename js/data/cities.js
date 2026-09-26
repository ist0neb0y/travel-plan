// 城市基础数据
const CITIES_DATA = {
  beijing: { name: '北京', coords: { lat: 39.9042, lng: 116.4074 }, region: '华北' },
  shanghai: { name: '上海', coords: { lat: 31.2304, lng: 121.4737 }, region: '华东' },
  guangzhou: { name: '广州', coords: { lat: 23.1291, lng: 113.2644 }, region: '华南' },
  shenzhen: { name: '深圳', coords: { lat: 22.5431, lng: 114.0579 }, region: '华南' },
  chengdu: { name: '成都', coords: { lat: 30.5728, lng: 104.0668 }, region: '西南' },
  hangzhou: { name: '杭州', coords: { lat: 30.2741, lng: 120.1551 }, region: '华东' },
  xian: { name: '西安', coords: { lat: 34.3416, lng: 108.9398 }, region: '西北' },
  chongqing: { name: '重庆', coords: { lat: 29.4316, lng: 106.9123 }, region: '西南' },
  xiamen: { name: '厦门', coords: { lat: 24.4798, lng: 118.0894 }, region: '华东' },
  lijiang: { name: '丽江', coords: { lat: 26.8721, lng: 100.2336 }, region: '西南' },
  sanya: { name: '三亚', coords: { lat: 18.2528, lng: 109.5119 }, region: '海南' },
  kyoto: { name: '京都', coords: { lat: 35.0116, lng: 135.7681 }, region: '日本关西' },
  osaka: { name: '大阪', coords: { lat: 34.6937, lng: 135.5023 }, region: '日本关西' },
  tokyo: { name: '东京', coords: { lat: 35.6762, lng: 139.6503 }, region: '日本关东' },
  seoul: { name: '首尔', coords: { lat: 37.5665, lng: 126.9780 }, region: '韩国' },
  bangkok: { name: '曼谷', coords: { lat: 13.7563, lng: 100.5018 }, region: '东南亚' }
};

// 季节规则（用于 AI 复述提醒）
const SEASON_RULES = {
  sakura_kyoto: {
    cities: ['kyoto'],
    startMonth: 3, startDay: 20, endMonth: 4, endDay: 10,
    message: '樱花季（3月底-4月初最佳）'
  },
  plum_rain: {
    cities: ['shanghai', 'hangzhou', 'nanjing'],
    startMonth: 6, startDay: 15, endMonth: 7, endDay: 15,
    message: '梅雨季（多雨）'
  },
  typhoon: {
    cities: ['shanghai', 'xiamen', 'guangzhou', 'shenzhen'],
    startMonth: 7, endMonth: 10,
    message: '台风季'
  },
  winter_snow: {
    cities: ['beijing', 'xian', 'harbin'],
    startMonth: 12, endMonth: 2,
    message: '严寒/可能下雪'
  }
};

function getSeasonHint(cityKey, date) {
  const month = new Date(date).getMonth() + 1;
  const day = new Date(date).getDate();

  for (const [key, rule] of Object.entries(SEASON_RULES)) {
    if (!rule.cities.includes(cityKey)) continue;

    if (key === 'sakura_kyoto') {
      if (month === 4 && day > 10) {
        return `⚠️ ${rule.message}，4月中下旬偏晚`;
      } else if (month === 5) {
        return `⚠️ ${rule.message}，5月已结束，樱花已落`;
      }
    } else if (key === 'plum_rain') {
      if ((month === 6 && day >= 15) || (month === 7 && day <= 15)) {
        return `⚠️ ${rule.message}`;
      }
    } else if (key === 'typhoon') {
      if (month >= 7 && month <= 10) {
        return `⚠️ ${rule.message}`;
      }
    } else if (key === 'winter_snow') {
      if (month === 12 || month <= 2) {
        return `⚠️ ${rule.message}`;
      }
    }
  }
  return null;
}