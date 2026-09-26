// 欢迎页组件 - v2 一句话输入
const WelcomeView = {
  template: `
    <div class="welcome-view">
      <div class="welcome-card">
        <h2>事无巨细规划你的下一次旅行</h2>

        <div class="input-wrapper">
          <textarea
            v-model="userInput"
            placeholder="🎤 一句话告诉我你的旅行计划...&#10;&#10;例：带爸妈去京都看樱花，5月初，8天"
            rows="3"
          ></textarea>
        </div>

        <div class="examples">
          <div class="example-label">尝试示例：</div>
          <div class="example-tags">
            <span class="example-tag" @click="useExample(0)">北京5日，2大1小，爱吃美食</span>
            <span class="example-tag" @click="useExample(1)">带爸妈去京都看樱花，5月初，8天</span>
            <span class="example-tag" @click="useExample(2)">三亚7天，4大2老，预算宽松</span>
          </div>
        </div>

        <button class="btn-primary" :disabled="!userInput.trim()" @click="startChat">
          开始规划 →
        </button>
      </div>

      <div class="feature-grid">
        <div class="feature-item">
          <div class="feature-icon">🧠</div>
          <div class="feature-title">AI 智能问答</div>
          <div class="feature-desc">3 步了解需求</div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">🌤️</div>
          <div class="feature-title">天气自动联动</div>
          <div class="feature-desc">雨天智能调整</div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">👴👶</div>
          <div class="feature-title">老幼专属适配</div>
          <div class="feature-desc">行程量体裁衣</div>
        </div>
        <div class="feature-item">
          <div class="feature-icon">📲</div>
          <div class="feature-title">微信提醒</div>
          <div class="feature-desc">定时推送行程</div>
        </div>
      </div>
    </div>
  `,
  data() {
    return {
      userInput: '',
      examples: [
        '北京5日，2大1小，爱吃美食',
        '带爸妈去京都看樱花，5月初，8天',
        '三亚7天，4大2老，预算宽松'
      ]
    };
  },
  methods: {
    useExample(idx) {
      this.userInput = this.examples[idx];
    },
    startChat() {
      if (!this.userInput.trim()) return;
      this.$emit('start', { input: this.userInput });
    }
  }
};