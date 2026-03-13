// 游戏主页面
const app = getApp();

Page({
  data: {
    playerData: null,
    players: [],
    mapSize: 11, // 显示 11x11 地图
    cellSize: 60,
    messages: [],
    inputMessage: '',
    showChat: false,
    resources: {
      gold: 0,
      wood: 0,
      food: 0,
      stone: 0
    }
  },

  onLoad() {
    this.initGame();
  },

  onShow() {
    if (!app.globalData.isConnected) {
      this.connectServer();
    }
  },

  onHide() {
    // 页面隐藏时不断开连接
  },

  // 初始化游戏
  initGame() {
    const playerData = app.globalData.playerData;
    if (playerData) {
      this.setData({
        playerData: playerData,
        resources: playerData.resources || {}
      });
    }

    this.setupEventHandlers();
  },

  // 连接服务器
  async connectServer() {
    try {
      const client = app.globalData.gameClient;
      await client.connect('localhost', 8080);
      
      // 获取视野内玩家
      client.who();
    } catch (e) {
      console.error('连接失败:', e);
      wx.showToast({
        title: '连接服务器失败',
        icon: 'none'
      });
    }
  },

  // 设置事件处理器
  setupEventHandlers() {
    const client = app.globalData.gameClient;

    // 移动响应
    client.on('move', (data) => {
      if (data.success) {
        this.updatePlayerPosition(data.x, data.y);
      }
    });

    // 视野内玩家
    client.on('who', (players) => {
      this.setData({ players });
    });

    // 玩家进入
    client.on('playerEnter', (data) => {
      const players = this.data.players.filter(p => p.player_id !== data.player_id);
      players.push({
        player_id: data.player_id,
        username: '玩家' + data.player_id,
        x: data.x,
        y: data.y
      });
      this.setData({ players });
    });

    // 玩家离开
    client.on('playerLeave', (data) => {
      const players = this.data.players.filter(p => p.player_id !== data.player_id);
      this.setData({ players });
    });

    // 玩家移动
    client.on('playerMove', (data) => {
      const players = this.data.players.map(p => {
        if (p.player_id === data.player_id) {
          return { ...p, x: data.x, y: data.y };
        }
        return p;
      });
      this.setData({ players });
    });

    // 聊天广播
    client.on('chatBroadcast', (data) => {
      this.addMessage(data);
    });
  },

  // 更新玩家位置
  updatePlayerPosition(x, y) {
    const playerData = { ...this.data.playerData, x, y };
    this.setData({ playerData });
    app.globalData.playerData = playerData;
  },

  // 移动
  move(e) {
    const direction = e.currentTarget.dataset.direction;
    const { playerData } = this.data;
    
    if (!playerData) return;

    let { x, y } = playerData;
    
    switch(direction) {
      case 'up': y -= 1; break;
      case 'down': y += 1; break;
      case 'left': x -= 1; break;
      case 'right': x += 1; break;
    }

    const client = app.globalData.gameClient;
    client.move(x, y);
  },

  // 建造
  build(e) {
    const type = e.currentTarget.dataset.type;
    const { playerData } = this.data;
    
    if (!playerData) return;

    const client = app.globalData.gameClient;
    client.build(type, playerData.x, playerData.y);
    
    wx.showToast({
      title: `建造${type}`,
      icon: 'none'
    });
  },

  // 获取地图格子样式
  getCellStyle(x, y) {
    const { playerData, players } = this.data;
    
    // 检查是否是当前玩家
    if (playerData && playerData.x === x && playerData.y === y) {
      return 'cell-player';
    }
    
    // 检查是否是其他玩家
    const otherPlayer = players.find(p => p.x === x && p.y === y);
    if (otherPlayer) {
      return 'cell-other';
    }
    
    return 'cell-empty';
  },

  // 获取地图格子内容
  getCellContent(x, y) {
    const { playerData, players } = this.data;
    
    if (playerData && playerData.x === x && playerData.y === y) {
      return '我';
    }
    
    const otherPlayer = players.find(p => p.x === x && p.y === y);
    if (otherPlayer) {
      return '他';
    }
    
    return '';
  },

  // 计算地图显示范围
  getMapRange() {
    const { playerData, mapSize } = this.data;
    if (!playerData) return [];

    const range = [];
    const halfSize = Math.floor(mapSize / 2);
    
    for (let dy = -halfSize; dy <= halfSize; dy++) {
      const row = [];
      for (let dx = -halfSize; dx <= halfSize; dx++) {
        row.push({
          x: playerData.x + dx,
          y: playerData.y + dy,
          style: this.getCellStyle(playerData.x + dx, playerData.y + dy),
          content: this.getCellContent(playerData.x + dx, playerData.y + dy)
        });
      }
      range.push(row);
    }
    
    return range;
  },

  // 切换聊天显示
  toggleChat() {
    this.setData({
      showChat: !this.data.showChat
    });
  },

  // 输入消息
  onMessageInput(e) {
    this.setData({ inputMessage: e.detail.value });
  },

  // 发送消息
  sendMessage() {
    const { inputMessage } = this.data;
    if (!inputMessage.trim()) return;

    const client = app.globalData.gameClient;
    client.chat(inputMessage);
    
    this.setData({ inputMessage: '' });
  },

  // 添加消息
  addMessage(data) {
    const messages = this.data.messages.slice(-49); // 保留最近50条
    messages.push({
      username: data.username,
      content: data.content,
      time: new Date(data.timestamp * 1000).toLocaleTimeString()
    });
    this.setData({ messages });
  }
});
