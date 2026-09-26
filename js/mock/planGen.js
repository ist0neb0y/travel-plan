// Mock 行程生成器
// 基于人员结构和目的地生成行程

const MOCK_SPOTS = {
  kyoto: [
    { name: '京都站', type: 'transit', duration: 1, indoor: false, suitable: { elder: 5, child: 4 } },
    { name: '清水寺', type: 'sight', duration: 2.5, indoor: false, suitable: { elder: 4, child: 5 } },
    { name: '金阁寺', type: 'sight', duration: 2, indoor: false, suitable: { elder: 5, child: 5 } },
    { name: '祇园', type: 'leisure', duration: 2, indoor: false, suitable: { elder: 4, child: 4 } },
    { name: '伏见稻荷大社', type: 'sight', duration: 2.5, indoor: false, suitable: { elder: 2, child: 3, note: '爬山多，老人小孩慎选' } },
    { name: '岚山', type: 'sight', duration: 3, indoor: false, suitable: { elder: 2, child: 3, note: '竹林小径，老人小孩慎选' } },
    { name: '二条城', type: 'sight', duration: 2, indoor: true, suitable: { elder: 5, child: 4 } },
    { name: '京都国立博物馆', type: 'sight', duration: 2.5, indoor: true, suitable: { elder: 5, child: 4 } },
    { name: '拉面小路', type: 'food', duration: 1.5, indoor: true, suitable: { elder: 5, child: 5 } }
  ],
  osaka: [
    { name: '大阪城公园', type: 'sight', duration: 2.5, indoor: false, suitable: { elder: 4, child: 5 } },
    { name: '道顿堀', type: 'food', duration: 2, indoor: false, suitable: { elder: 4, child: 5 } },
    { name: '环球影城', type: 'leisure', duration: 8, indoor: false, suitable: { elder: 1, child: 5, note: '全日游，适合儿童，老人慎选' } },
    { name: '黑门市场', type: 'food', duration: 2, indoor: false, suitable: { elder: 4, child: 4 } }
  ],
  tokyo: [
    { name: '浅草寺', type: 'sight', duration: 2, indoor: false, suitable: { elder: 5, child: 5 } },
    { name: '东京塔', type: 'sight', duration: 2, indoor: true, suitable: { elder: 5, child: 5 } },
    { name: '上野动物园', type: 'leisure', duration: 3, indoor: false, suitable: { elder: 3, child: 5 } },
    { name: '迪士尼乐园', type: 'leisure', duration: 8, indoor: false, suitable: { elder: 1, child: 5 } }
  ],
  beijing: [
    { name: '故宫', type: 'sight', duration: 3, indoor: true, suitable: { elder: 3, child: 3, note: '步行多，老人小孩注意' } },
    { name: '天坛', type: 'sight', duration: 2.5, indoor: false, suitable: { elder: 4, child: 4 } },
    { name: '颐和园', type: 'sight', duration: 3, indoor: false, suitable: { elder: 3, child: 4 } },
    { name: '长城（八达岭）', type: 'sight', duration: 4, indoor: false, suitable: { elder: 1, child: 2, note: '爬山多，老人小孩慎选' } },
    { name: '王府井', type: 'leisure', duration: 2, indoor: false, suitable: { elder: 5, child: 5 } },
    { name: '国家博物馆', type: 'sight', duration: 2.5, indoor: true, suitable: { elder: 5, child: 4 } }
  ],
  shanghai: [
    { name: '外滩', type: 'sight', duration: 2, indoor: false, suitable: { elder: 5, child: 5 } },
    { name: '豫园', type: 'sight', duration: 2, indoor: false, suitable: { elder: 4, child: 4 } },
    { name: '迪士尼乐园', type: 'leisure', duration: 8, indoor: false, suitable: { elder: 1, child: 5 } },
    { name: '田子坊', type: 'leisure', duration: 2, indoor: false, suitable: { elder: 4, child: 4 } },
    { name: '东方明珠', type: 'sight', duration: 2, indoor: true, suitable: { elder: 4, child: 5 } },
    { name: '上海博物馆', type: 'sight', duration: 2.5, indoor: true, suitable: { elder: 5, child: 4 } }
  ],
  chengdu: [
    { name: '大熊猫繁育研究基地', type: 'leisure', duration: 3, indoor: false, suitable: { elder: 4, child: 5 } },
    { name: '宽窄巷子', type: 'leisure', duration: 2, indoor: false, suitable: { elder: 5, child: 5 } },
    { name: '锦里', type: 'leisure', duration: 2, indoor: false, suitable: { elder: 5, child: 5 } },
    { name: '都江堰', type: 'sight', duration: 3, indoor: false, suitable: { elder: 3, child: 3 } },
    { name: '武侯祠', type: 'sight', duration: 2, indoor: false, suitable: { elder: 5, child: 4 } }
  ],
  hangzhou: [
    { name: '西湖', type: 'sight', duration: 3, indoor: false, suitable: { elder: 4, child: 5 } },
    { name: '灵隐寺', type: 'sight', duration: 2.5, indoor: false, suitable: { elder: 4, child: 4 } },
    { name: '宋城', type: 'leisure', duration: 3, indoor: false, suitable: { elder: 4, child: 5 } },
    { name: '千岛湖', type: 'sight', duration: 5, indoor: false, suitable: { elder: 3, child: 4 } }
  ]
};

// Mock 天气生成（基于季节规律）
function mockWeather(cityKey, date) {
  const month = new Date(date).getMonth() + 1;
  const base = { cityKey, date };

  // 简单规则
  if (month >= 6 && month <= 8) {
    // 夏季
    if (Math.random() < 0.3) {
      return { ...base, weather: 'rain', icon: '🌧️', temp: 25, desc: '雨' };
    }
    return { ...base, weather: 'sunny', icon: '☀️', temp: 32, desc: '晴' };
  } else if (month >= 12 || month <= 2) {
    return { ...base, weather: 'cold', icon: '❄️', temp: 5, desc: '寒冷' };
  } else {
    return { ...base, weather: 'sunny', icon: '🌤️', temp: 20, desc: '晴' };
  }
}

// 生成行程
function generatePlan(input, people, budget) {
  const days = input.duration || 5;
  const cities = input.destinations;
  const plan = [];

  // 每天的景点数量限制
  const spotLimit = (people.elder >= 2 || people.child <= 6) ? 2 : 3;

  for (let i = 0; i < days; i++) {
    const city = cities[Math.min(i, cities.length - 1)];
    if (!city) continue;

    const citySpots = MOCK_SPOTS[city.key] || [];
    const weather = mockWeather(city.key, addDays(input.startDate, i));

    // 筛选适合的景点
    const suitable = citySpots.filter(s => {
      if (people.elder >= 2 && s.suitable.elder <= 2) return false;
      if (people.child >= 1 && s.suitable.child <= 2) return false;
      return true;
    });

    const daySpots = suitable.slice(i * spotLimit, (i + 1) * spotLimit);

    // 雨天调整
    const adjusted = daySpots.map(spot => {
      if (weather.weather === 'rain' && !spot.indoor && people.elder) {
        const indoorAlt = suitable.find(s => s.indoor && s !== spot);
        if (indoorAlt) {
          return { ...spot, adjusted: true, originalName: spot.name, reason: '雨天+老人优先室内' };
        }
      }
      return spot;
    });

    plan.push({
      day: i + 1,
      date: addDays(input.startDate, i),
      cityKey: city.key,
      cityName: city.name,
      weather,
      spots: adjusted,
      lunch: people.elder ? '清淡餐厅（如：粤菜/粥品）' : people.child ? '亲子餐厅（儿童菜单）' : '当地特色餐厅',
      hotel: getHotelRecommendation(people, budget),
      transport: getTransportRecommendation(people)
    });
  }

  return plan;
}

function getHotelRecommendation(people, budget) {
  const budgetMap = { economy: '经济型酒店', standard: '3星酒店', comfort: '4星酒店', luxury: '5星/精品酒店' };
  let roomType = '标准双床房';
  if (people.elder) roomType = '无障碍房（含电梯）';
  if (people.child && people.elder) roomType = '家庭房 + 无障碍双床房';
  else if (people.child) roomType = '亲子家庭房（含早）';
  return `${budgetMap[budget]} · ${roomType}`;
}

function getTransportRecommendation(people) {
  if (people.elder >= 2) return '打车为主，少换乘';
  if (people.child >= 1) return '预叫网约车（含儿童安全座椅）';
  return '地铁/打车混合';
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}