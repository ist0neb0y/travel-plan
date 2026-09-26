// 主应用 - 状态机
const App = {
  template: `
    <div class="app-container">
      <!-- 顶部栏 -->
      <div class="app-header">
        <h1>🚀 旅行规划管家</h1>
        <button class="help-btn" @click="showHelp">❓ 帮助</button>
      </div>

      <!-- 主内容区 -->
      <div class="app-main">
        <welcome-view v-if="state === 'idle'" @start="handleStart" />
        <chat-view
          v-else-if="state === 'chat'"
          :initial-input="userInput"
          :ai-understood="aiResult"
          @confirm="handleConfirm"
        />
        <loading-view
          v-else-if="state === 'loading'"
          :destinations="aiResult ? aiResult.destinations : []"
        />
        <result-view
          v-else-if="state === 'result'"
          :plan="plan"
          :from-city-name="getCityName(aiResult.fromCity)"
          :total-people="getTotalPeople()"
          @restart="handleRestart"
        />
      </div>
    </div>
  `,
  components: {
    WelcomeView,
    ChatView,
    LoadingView,
    ResultView
  },
  data() {
    return {
      state: 'idle',  // idle | chat | loading | result
      userInput: '',
      aiResult: null,
      plan: [],
      peopleConfig: { adults: 2, elder: 0, child: 0 }
    };
  },
  methods: {
    handleStart(payload) {
      this.userInput = payload.input;
      this.aiResult = mockExtract(this.userInput);
      this.state = 'chat';
    },
    handleConfirm(form) {
      // 保存人员配置
      this.peopleConfig = {
        adults: form.adults,
        elder: (form.elder1 || 0) + (form.elder2 || 0) + (form.elder3 || 0),
        child: (form.child1 || 0) + (form.child2 || 0) + (form.child3 || 0)
      };

      // 构造 aiResult 用于行程生成
      this.aiResult = {
        fromCity: form.fromCity,
        destinations: form.destinations.map(key => ({
          key, name: CITIES_DATA[key].name
        })),
        startDate: form.startDate,
        endDate: form.endDate,
        duration: this.calcDuration(form.startDate, form.endDate)
      };

      this.state = 'loading';

      // 模拟生成延时
      setTimeout(() => {
        this.plan = generatePlan(this.aiResult, this.peopleConfig, form.budget);
        this.state = 'result';
      }, 2500);
    },
    handleRestart() {
      this.state = 'idle';
      this.userInput = '';
      this.aiResult = null;
      this.plan = [];
    },
    getCityName(key) {
      return CITIES_DATA[key] ? CITIES_DATA[key].name : '';
    },
    getTotalPeople() {
      return this.peopleConfig.adults + this.peopleConfig.elder + this.peopleConfig.child;
    },
    calcDuration(start, end) {
      if (!start || !end) return 0;
      return Math.ceil((new Date(end) - new Date(start)) / 86400000) + 1;
    },
    showHelp() {
      alert(`旅行规划管家 - 使用帮助

1. 在欢迎页输入一句话描述你的旅行计划
   例：带爸妈去京都看樱花，5月初，8天

2. AI 会自动提取关键信息，你可以在 3 步对话中微调

3. 生成完整行程，包括时间轴、地图、预算、行李清单

4. 点击右上角按钮查看预算详情、行李清单、分享行程

M2 即将上线：微信推送、AI 真实生成、真实景点数据`);
    }
  }
};

// 启动应用
const app = Vue.createApp(App);
app.mount('#app');