// 结果页 - 时间轴 + 地图
const ResultView = {
  template: `
    <div class="result-view">
      <div class="result-header">
        <div class="header-title">
          <span class="check-icon">✅</span>
          <span>{{ fromCityName }}→{{ destNames }} {{ plan.length }}天{{ plan.length-1 }}晚</span>
        </div>
        <div class="header-actions">
          <button class="icon-btn" @click="openShare">📤 分享</button>
          <button class="icon-btn" @click="openBudget">💼 预算</button>
          <button class="icon-btn" @click="openLuggage">🧳</button>
          <button class="icon-btn" @click="restart">🔄</button>
        </div>
      </div>

      <div class="result-summary-bar">
        <span class="summary-item">
          💰 总预算 <strong>¥{{ totalBudget.toLocaleString() }}</strong>
        </span>
        <span class="summary-item">
          👤 人均 <strong>¥{{ Math.round(totalBudget / totalPeople / plan.length) }}/天</strong>
        </span>
        <span class="summary-item">
          👥 {{ totalPeople }} 人
        </span>
      </div>

      <div class="result-main">
        <!-- 左侧：时间轴 -->
        <div class="timeline-panel">
          <div
            v-for="day in plan"
            :key="day.day"
            class="day-card"
            :class="{active: activeDay === day.day}"
            @click="activeDay = day.day"
          >
            <div class="day-header">
              <span class="day-num">Day {{ day.day }}</span>
              <span class="city-badge">{{ day.cityName }}</span>
              <span class="day-date">{{ day.date }}</span>
              <span class="weather-badge">{{ day.weather.icon }} {{ day.weather.temp }}°C</span>
            </div>

            <div v-if="day.weather.weather === 'rain'" class="weather-warning">
              ⚠️ 雨天行程已调整（老人优先室内）
            </div>

            <div class="time-slots">
              <div class="time-slot">
                <span class="time-label">上午</span>
                <span class="slot-content">
                  <template v-if="day.spots[0]">
                    <span :class="{adjusted: day.spots[0].adjusted}">{{ day.spots[0].name }}</span>
                    <span class="duration">({{ day.spots[0].duration }}h)</span>
                    <span v-if="day.spots[0].adjusted" class="badge-adjust">已调整</span>
                  </template>
                  <template v-else>自由活动</template>
                </span>
              </div>
              <div class="time-slot">
                <span class="time-label">中午</span>
                <span class="slot-content">{{ day.lunch }}</span>
              </div>
              <div class="time-slot" v-if="day.spots[1]">
                <span class="time-label">下午</span>
                <span class="slot-content">
                  <span :class="{adjusted: day.spots[1].adjusted}">{{ day.spots[1].name }}</span>
                  <span class="duration">({{ day.spots[1].duration }}h)</span>
                </span>
              </div>
              <div class="time-slot" v-if="day.spots[2]">
                <span class="time-label">晚上</span>
                <span class="slot-content">
                  <span :class="{adjusted: day.spots[2].adjusted}">{{ day.spots[2].name }}</span>
                  <span class="duration">({{ day.spots[2].duration }}h)</span>
                </span>
              </div>
              <div class="time-slot">
                <span class="time-label">住宿</span>
                <span class="slot-content hotel">{{ day.hotel }}</span>
              </div>
              <div class="time-slot">
                <span class="time-label">交通</span>
                <span class="slot-content transport">{{ day.transport }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：地图 -->
        <div class="map-panel">
          <div class="map-tabs">
            <button
              v-for="city in uniqueCities"
              :key="city.key"
              class="map-tab"
              :class="{active: activeCity === city.key}"
              @click="activeCity = city.key"
            >
              {{ city.name }}
            </button>
          </div>
          <div class="map-placeholder">
            <div class="map-icon">🗺️</div>
            <div>{{ activeCityName }}</div>
            <div class="map-coords">{{ activeCoords }}</div>
            <div class="map-note">M2 接入腾讯地图 SDK</div>
            <div class="map-markers">
              <div v-for="spot in currentDaySpots" :key="spot.name" class="map-marker">
                📍 {{ spot.name }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 预算抽屉 -->
      <transition name="slide">
        <div v-if="drawer === 'budget'" class="drawer" @click.self="closeDrawer">
          <div class="drawer-content">
            <div class="drawer-header">
              <h3>💰 预算明细</h3>
              <button @click="closeDrawer">×</button>
            </div>
            <div class="drawer-body">
              <div v-for="item in budgetBreakdown" :key="item.label" class="budget-item">
                <span class="budget-label">{{ item.label }}</span>
                <div class="budget-bar">
                  <div class="budget-fill" :style="{width: item.percent + '%'}"></div>
                </div>
                <span class="budget-amount">¥{{ item.amount.toLocaleString() }}</span>
              </div>
              <div class="budget-total">
                <span>合计</span>
                <span class="total-amount">¥{{ totalBudget.toLocaleString() }}</span>
              </div>
              <div class="budget-per-person">
                人均 ¥{{ Math.round(totalBudget / totalPeople / plan.length) }}/天
              </div>
            </div>
          </div>
        </div>
      </transition>

      <!-- 行李抽屉 -->
      <transition name="slide">
        <div v-if="drawer === 'luggage'" class="drawer" @click.self="closeDrawer">
          <div class="drawer-content">
            <div class="drawer-header">
              <h3>🧳 行李清单</h3>
              <button @click="closeDrawer">×</button>
            </div>
            <div class="drawer-body">
              <div v-for="cat in luggageList" :key="cat.title" class="luggage-cat">
                <h4>{{ cat.title }}</h4>
                <div class="luggage-items">
                  <label v-for="item in cat.items" :key="item" class="luggage-item">
                    <input type="checkbox">
                    <span>{{ item }}</span>
                  </label>
                </div>
              </div>
              <div class="drawer-actions">
                <button class="btn-secondary">全选</button>
                <button class="btn-secondary">复制</button>
              </div>
            </div>
          </div>
        </div>
      </transition>

      <!-- 分享抽屉 -->
      <transition name="slide">
        <div v-if="drawer === 'share'" class="drawer" @click.self="closeDrawer">
          <div class="drawer-content">
            <div class="drawer-header">
              <h3>📤 分享行程</h3>
              <button @click="closeDrawer">×</button>
            </div>
            <div class="drawer-body">
              <p class="share-hint">M2 阶段支持微信分享 / 生成图片</p>
              <div class="share-preview">
                <p>{{ fromCityName }}→{{ destNames }} {{ plan.length }}天行程</p>
                <p class="preview-detail">¥{{ totalBudget.toLocaleString() }} · {{ totalPeople }}人</p>
              </div>
              <button class="btn-primary">复制 Markdown</button>
            </div>
          </div>
        </div>
      </transition>
    </div>
  `,
  props: {
    plan: Array,
    fromCityName: String,
    totalPeople: Number
  },
  data() {
    return {
      activeDay: 1,
      activeCity: '',
      drawer: null
    };
  },
  computed: {
    destNames() {
      const cities = [...new Set(this.plan.map(d => d.cityName))];
      return cities.join('-');
    },
    uniqueCities() {
      const seen = new Set();
      const result = [];
      this.plan.forEach(d => {
        if (!seen.has(d.cityKey)) {
          seen.add(d.cityKey);
          result.push({ key: d.cityKey, name: d.cityName });
        }
      });
      return result;
    },
    activeCityName() {
      const c = CITIES_DATA[this.activeCity];
      return c ? c.name : '';
    },
    activeCoords() {
      const c = CITIES_DATA[this.activeCity];
      return c ? `${c.coords.lat}, ${c.coords.lng}` : '';
    },
    currentDaySpots() {
      const day = this.plan.find(d => d.day === this.activeDay);
      return day ? day.spots : [];
    },
    totalBudget() {
      // 简化预算：每人每天 ¥800 标准
      return this.totalPeople * this.plan.length * 800;
    },
    budgetBreakdown() {
      const total = this.totalBudget;
      const items = [
        { label: '住宿', percent: 42, ratio: 0.42 },
        { label: '交通', percent: 32, ratio: 0.32 },
        { label: '餐饮', percent: 13, ratio: 0.13 },
        { label: '门票', percent: 8, ratio: 0.08 },
        { label: '其他', percent: 5, ratio: 0.05 }
      ];
      return items.map(item => ({
        ...item,
        amount: Math.round(total * item.ratio)
      }));
    },
    luggageList() {
      const list = [
        { title: '👕 上装', items: ['T恤 ×5', '卫衣 ×2', '薄外套 ×1'] },
        { title: '👖 下装', items: ['长裤 ×3', '运动裤 ×2'] },
        { title: '👟 鞋类', items: ['舒适运动鞋', '凉鞋'] }
      ];

      const month = new Date(this.plan[0]?.date || Date.now()).getMonth() + 1;
      if (month >= 6 && month <= 9) {
        list.push({ title: '☔ 雨具/防晒', items: ['折叠伞', '防晒霜', '遮阳帽'] });
      } else if (month <= 2 || month >= 12) {
        list.push({ title: '🧣 保暖', items: ['羽绒服', '围巾手套', '暖宝宝'] });
      }

      list.push({ title: '💊 药品', items: ['感冒药', '肠胃药', '创可贴'] });

      // 老人小孩特殊
      const hasElder = this.totalPeople >= 2;
      if (hasElder) {
        list.push({ title: '👴 老人专属', items: ['护膝', '慢病药', '拐杖'] });
      }

      return list;
    }
  },
  mounted() {
    if (this.plan.length > 0) {
      this.activeCity = this.plan[0].cityKey;
    }
  },
  watch: {
    activeDay() {
      const day = this.plan.find(d => d.day === this.activeDay);
      if (day) this.activeCity = day.cityKey;
    }
  },
  methods: {
    openBudget() { this.drawer = 'budget'; },
    openLuggage() { this.drawer = 'luggage'; },
    openShare() { this.drawer = 'share'; },
    closeDrawer() { this.drawer = null; },
    restart() {
      this.$emit('restart');
    }
  }
};