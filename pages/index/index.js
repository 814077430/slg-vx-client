// 登录/注册页面
const app = getApp();

Page({
  data: {
    activeTab: 'login', // login | register
    username: '',
    password: '',
    email: '',
    isLoading: false,
    errorMsg: ''
  },

  onLoad() {
    // 检查是否已登录
    const userInfo = app.globalData.userInfo;
    if (userInfo) {
      wx.switchTab({
        url: '/pages/game/game'
      });
    }
  },

  // 切换标签
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      activeTab: tab,
      errorMsg: ''
    });
  },

  // 输入处理
  onUsernameInput(e) {
    this.setData({ username: e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },

  onEmailInput(e) {
    this.setData({ email: e.detail.value });
  },

  // 登录
  async login() {
    const { username, password } = this.data;
    
    if (!username || !password) {
      this.setData({ errorMsg: '请输入用户名和密码' });
      return;
    }

    this.setData({ isLoading: true, errorMsg: '' });

    try {
      const client = app.globalData.gameClient;
      
      // 连接服务器
      await client.connect('localhost', 8080);
      
      // 注册回调
      client.on('loginSuccess', (data) => {
        this.setData({ isLoading: false });
        
        // 保存登录信息
        wx.setStorageSync('auth_token', data.player_id);
        wx.setStorageSync('user_info', {
          playerId: data.player_id,
          username: data.player_data.username
        });
        
        app.globalData.userInfo = {
          playerId: data.player_id,
          username: data.player_data.username
        };
        app.globalData.playerData = data.player_data;
        
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        });
        
        // 跳转到游戏页面
        wx.switchTab({
          url: '/pages/game/game'
        });
      });

      client.on('loginFail', (msg) => {
        this.setData({
          isLoading: false,
          errorMsg: msg
        });
      });

      // 发送登录请求
      client.login(username, password);
      
    } catch (e) {
      this.setData({
        isLoading: false,
        errorMsg: '连接服务器失败'
      });
    }
  },

  // 注册
  async register() {
    const { username, password, email } = this.data;
    
    if (!username || !password || !email) {
      this.setData({ errorMsg: '请填写所有字段' });
      return;
    }

    if (password.length < 6) {
      this.setData({ errorMsg: '密码至少6位' });
      return;
    }

    this.setData({ isLoading: true, errorMsg: '' });

    try {
      const client = app.globalData.gameClient;
      
      await client.connect('localhost', 8080);
      
      client.on('register', (data) => {
        this.setData({ isLoading: false });
        
        if (data.success) {
          wx.showToast({
            title: '注册成功',
            icon: 'success'
          });
          
          // 切换到登录页
          this.setData({
            activeTab: 'login',
            password: ''
          });
        } else {
          this.setData({
            errorMsg: data.message
          });
        }
      });

      client.register(username, password, email);
      
    } catch (e) {
      this.setData({
        isLoading: false,
        errorMsg: '连接服务器失败'
      });
    }
  },

  // 游客登录
  guestLogin() {
    this.setData({
      username: 'guest' + Math.floor(Math.random() * 10000),
      password: '123456'
    });
    this.login();
  }
});
