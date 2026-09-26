// Mock AI - 从一句话输入提取关键信息
// M1 阶段使用正则匹配，M2 阶段替换为真实 DeepSeek 调用

function mockExtract(input) {
  const result = {
    fromCity: null,
    fromCityName: null,
    destinations: [],
    startDate: null,
    endDate: null,
    duration: null,
    travelers: null,
    seasonHint: null,
    confidence: 0
  };

  // 1. 提取出发地
  const fromMatch = input.match(/从([\u4e00-\u9fa5]{2,4})出发?|在([\u4e00-\u9fa5]{2,4})出发|起点([\u4e00-\u9fa5]{2,4})/);
  if (fromMatch) {
    const cityName = fromMatch[1] || fromMatch[2] || fromMatch[3];
    const city = findCityByName(cityName);
    if (city) {
      result.fromCity = city.key;
      result.fromCityName = city.value.name;
    }
  }

  // 2. 提取目的地
  const destPatterns = [
    /去([\u4e00-\u9fa5]{2,4})[看玩赏观]/g,
    /到([\u4e00-\u9fa5]{2,4})/g,
    /([\u4e00-\u9fa5]{2,4})游/g,
    /想去[的]?是?([\u4e00-\u9fa5]{2,4})/g
  ];
  const destNames = new Set();
  destPatterns.forEach(pattern => {
    let m;
    while ((m = pattern.exec(input)) !== null) {
      const name = m[1];
      if (name && !['那里', '这里', '那里', '那个'].includes(name)) {
        destNames.add(name);
      }
    }
  });

  // 也尝试匹配纯名称（自动从 CITIES_DATA 提取）
  Object.values(CITIES_DATA).forEach(city => {
    if (input.includes(city.name)) destNames.add(city.name);
  });

  destNames.forEach(name => {
    const city = findCityByName(name);
    if (city && !result.destinations.some(d => d.key === city.key)) {
      result.destinations.push({ key: city.key, name: city.value.name });
    }
  });

  // 3. 提取日期
  const yearMatch = input.match(/(\d{4})年/);
  let year = yearMatch ? parseInt(yearMatch[1]) : new Date().getFullYear();
  if (input.includes('明年')) year += 1;
  if (input.includes('后年')) year += 2;

  // 模式 A: 5月1日到5月8日
  const dateMatch = input.match(/(\d{1,2})月(\d{1,2})[日号]?\s*[到\-~至]\s*(\d{1,2})月(\d{1,2})[日号]?/);
  // 模式 B: 5月初 / 5月中旬 / 5月底
  const fuzzyMatch = input.match(/(\d{1,2})月(初|中旬?|底|末)/);
  // 模式 C: 两个日期列举
  const dateMatch2 = input.match(/(\d{1,2})月(\d{1,2})[日号]?/g);

  if (dateMatch) {
    const sM = parseInt(dateMatch[1]), sD = parseInt(dateMatch[2]);
    const eM = parseInt(dateMatch[3]), eD = parseInt(dateMatch[4]);
    result.startDate = `${year}-${String(sM).padStart(2,'0')}-${String(sD).padStart(2,'0')}`;
    result.endDate = `${year}-${String(eM).padStart(2,'0')}-${String(eD).padStart(2,'0')}`;
  } else if (fuzzyMatch) {
    const month = parseInt(fuzzyMatch[1]);
    const phase = fuzzyMatch[2];
    let startDay = 1;
    if (phase === '中旬' || phase === '中') startDay = 11;
    if (phase === '底' || phase === '末') startDay = 21;
    result.startDate = `${year}-${String(month).padStart(2,'0')}-${String(startDay).padStart(2,'0')}`;
  } else if (dateMatch2 && dateMatch2.length >= 1) {
    // 第一个匹配作为出发日
    const first = dateMatch2[0].match(/(\d{1,2})月(\d{1,2})/);
    const sM = parseInt(first[1]), sD = parseInt(first[2]);
    result.startDate = `${year}-${String(sM).padStart(2,'0')}-${String(sD).padStart(2,'0')}`;
    if (dateMatch2.length >= 2) {
      const second = dateMatch2[1].match(/(\d{1,2})月(\d{1,2})/);
      const eM = parseInt(second[1]), eD = parseInt(second[2]);
      result.endDate = `${year}-${String(eM).padStart(2,'0')}-${String(eD).padStart(2,'0')}`;
    }
  }

  // 4. 提取天数（避免与 "X日" 日期冲突）
  const dayMatch = input.match(/(\d+)\s*天(?![\d月])/);
  if (dayMatch) {
    result.duration = parseInt(dayMatch[1]);
  } else if (/[X天小Y]/.test(input)) {
    // 单独处理"5日"作为天数的情况
    const numDay = input.match(/(\d+)日(?!到|至|~|-)/);
    if (numDay && !result.startDate) {
      result.duration = parseInt(numDay[1]);
    }
  }

  // 如果有 startDate 和 duration 但没有 endDate，根据 duration 算 endDate
  if (result.startDate && result.duration && !result.endDate) {
    const d = new Date(result.startDate);
    d.setDate(d.getDate() + result.duration - 1);
    result.endDate = d.toISOString().slice(0,10);
  }

  // 如果有 startDate 和 endDate 但没有 duration
  if (result.startDate && result.endDate && !result.duration) {
    result.duration = Math.ceil((new Date(result.endDate) - new Date(result.startDate)) / 86400000) + 1;
  }

  // 5. 提取人数
  const peopleMatch = input.match(/(\d+)\s*[大]?人|(\d+)\s*位/);
  if (peopleMatch) {
    result.travelers = parseInt(peopleMatch[1] || peopleMatch[2]);
  }

  // 6. 季节提醒
  if (result.startDate && result.destinations.length > 0) {
    const hints = [];
    result.destinations.forEach(d => {
      const hint = getSeasonHint(d.key, result.startDate);
      if (hint && !hints.includes(hint)) hints.push(hint);
    });
    if (hints.length > 0) {
      result.seasonHint = hints.join('；');
    }
  }

  // 计算置信度
  let score = 0;
  if (result.fromCity) score += 0.2;
  if (result.destinations.length > 0) score += 0.3;
  if (result.startDate && result.endDate) score += 0.3;
  if (result.duration) score += 0.1;
  if (result.travelers) score += 0.1;
  result.confidence = score;

  return result;
}

function findCityByName(name) {
  for (const [key, value] of Object.entries(CITIES_DATA)) {
    if (value.name === name) return { key, value };
  }
  return null;
}