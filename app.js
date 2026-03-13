// SLG 微信小程序客户端
// 基于 slg-game 服务器协议

const GameClient = require('./utils/gameClient.js');

App({
  globalData: {
    userInfo: null,
    playerData: null,
    isConnected: false,
    gameClient: null,
    serverConfig: {
      host: 'localhost',
      port: 8081,  // WebSocket 网关端口
      path: '/ws'
    }
  },

  onLaunch() {
    console.log('SLG 小程序启动');
    
    // 初始化游戏客户端
    this.globalData.gameClient = new GameClient();
    
    // 检查登录状态
    const token = wx.getStorageSync('auth_token');
    if (token) {
      this.globalData.userInfo = wx.getStorageSync('user_info');
    }
  },

  onShow() {
    console.log('小程序显示');
  },

  onHide() {
    console.log('小程序隐藏');
    // 断开连接
    if (this.globalData.gameClient) {
      this.globalData.gameClient.disconnect();
    }
  },

  onError(msg) {
    console.error('小程序错误:', msg);
  }
});
