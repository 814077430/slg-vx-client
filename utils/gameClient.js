// 游戏客户端 - 与 slg-game 服务器通信
// 协议基于 protobuf，但小程序使用简化 JSON 格式

const PACKET_HEADER_SIZE = 12;
const MAGIC_NUMBER = 0x534C;
const PROTOCOL_VERSION = 1;

class GameClient {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.playerData = null;
    this.callbacks = {};
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
  }

  // 连接到服务器 (TCP)
  connect(host, port) {
    return new Promise((resolve, reject) => {
      try {
        this.socket = wx.createTCPSocket();

        this.socket.onConnect(() => {
          console.log('TCP 连接成功');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          resolve();
        });

        this.socket.onMessage((res) => {
          this.handleMessage(res.message);
        });

        this.socket.onClose(() => {
          console.log('TCP 连接关闭');
          this.isConnected = false;
          this.attemptReconnect();
        });

        this.socket.onError((err) => {
          console.error('TCP 错误:', err);
          reject(err);
        });

        // 连接服务器
        this.socket.connect({
          address: host,
          port: port
        });

      } catch (e) {
        reject(e);
      }
    });
  }

  // 断开连接
  disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // 重连
  attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`尝试重连 ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
      setTimeout(() => {
        this.connect('localhost', 8080);
      }, 3000);
    }
  }

  // 发送消息 (TCP)
  send(msgID, data) {
    if (!this.isConnected) {
      throw new Error('未连接到服务器');
    }

    const packet = this.encodePacket(msgID, data);
    this.socket.write({
      message: packet
    });
  }

  // 编码数据包 (二进制协议)
  encodePacket(msgID, data) {
    // 将数据序列化为 JSON
    const dataStr = JSON.stringify(data);
    const dataBytes = new TextEncoder().encode(dataStr);
    
    // 构建二进制包：Header(12) + Data
    const packet = new ArrayBuffer(HEADER_SIZE + dataBytes.length);
    const view = new DataView(packet);
    
    // Header
    view.setUint16(0, MAGIC_NUMBER, false);  // Magic (big-endian)
    view.setUint8(2, PROTOCOL_VERSION);       // Version
    view.setUint8(3, 0);                       // Flags
    view.setUint32(4, msgID, false);          // MsgID
    view.setUint32(8, dataBytes.length, false); // DataLen
    
    // Data
    const packetBytes = new Uint8Array(packet);
    packetBytes.set(dataBytes, HEADER_SIZE);
    
    return packetBytes;
  }

  // 处理收到的消息 (二进制)
  handleMessage(data) {
    try {
      // data 是 ArrayBuffer
      const view = new DataView(data);
      
      // 解析 Header
      const magic = view.getUint16(0, false);
      if (magic !== MAGIC_NUMBER) {
        console.error('Invalid magic number');
        return;
      }
      
      const version = view.getUint8(2);
      const msgID = view.getUint32(4, false);
      const dataLen = view.getUint32(8, false);
      
      // 解析 Data
      const dataBytes = new Uint8Array(data, HEADER_SIZE, dataLen);
      const dataStr = new TextDecoder().decode(dataBytes);
      const jsonData = JSON.parse(dataStr);
      
      this.dispatchMessage(msgID, jsonData);
    } catch (e) {
      console.error('解析消息失败:', e);
    }
  }

  // 分发消息到对应处理器
  dispatchMessage(msgID, data) {
    const handlers = {
      2001: this.handleLoginResponse.bind(this),
      2002: this.handleRegisterResponse.bind(this),
      2003: this.handleMoveResponse.bind(this),
      2004: this.handleBuildResponse.bind(this),
      2005: this.handleWhoResponse.bind(this),
      2010: this.handleChatResponse.bind(this),
      2011: this.handleChatBroadcast.bind(this),
      2006: this.handlePlayerEnter.bind(this),
      2007: this.handlePlayerLeave.bind(this),
      2008: this.handlePlayerMove.bind(this)
    };

    if (handlers[msgID]) {
      handlers[msgID](data);
    } else {
      console.log('未知消息类型:', msgID);
    }
  }

  // 登录响应
  handleLoginResponse(data) {
    console.log('登录响应:', data);
    if (data.success) {
      this.playerData = data.player_data;
      this.trigger('loginSuccess', data);
    } else {
      this.trigger('loginFail', data.message);
    }
  }

  // 注册响应
  handleRegisterResponse(data) {
    console.log('注册响应:', data);
    this.trigger('register', data);
  }

  // 移动响应
  handleMoveResponse(data) {
    console.log('移动响应:', data);
    if (data.success && this.playerData) {
      this.playerData.x = data.x;
      this.playerData.y = data.y;
    }
    this.trigger('move', data);
  }

  // 建造响应
  handleBuildResponse(data) {
    console.log('建造响应:', data);
    this.trigger('build', data);
  }

  // 视野内玩家响应
  handleWhoResponse(data) {
    console.log('视野玩家:', data);
    this.trigger('who', data.players);
  }

  // 聊天响应
  handleChatResponse(data) {
    console.log('聊天响应:', data);
    this.trigger('chat', data);
  }

  // 聊天广播
  handleChatBroadcast(data) {
    console.log('聊天广播:', data);
    this.trigger('chatBroadcast', data);
  }

  // 玩家进入视野
  handlePlayerEnter(data) {
    console.log('玩家进入:', data);
    this.trigger('playerEnter', data);
  }

  // 玩家离开视野
  handlePlayerLeave(data) {
    console.log('玩家离开:', data);
    this.trigger('playerLeave', data);
  }

  // 玩家移动通知
  handlePlayerMove(data) {
    console.log('玩家移动:', data);
    this.trigger('playerMove', data);
  }

  // 注册回调
  on(event, callback) {
    if (!this.callbacks[event]) {
      this.callbacks[event] = [];
    }
    this.callbacks[event].push(callback);
  }

  // 触发事件
  trigger(event, data) {
    if (this.callbacks[event]) {
      this.callbacks[event].forEach(cb => cb(data));
    }
  }

  // API 方法
  login(username, password) {
    this.send(1001, { username, password });
  }

  register(username, password, email) {
    this.send(1002, { username, password, email });
  }

  move(x, y) {
    this.send(1003, { x, y });
  }

  build(buildingType, x, y) {
    this.send(1004, { building_type: buildingType, x, y });
  }

  who() {
    this.send(1005, {});
  }

  chat(content, channel = 'world') {
    this.send(1010, { content, channel });
  }
}

module.exports = GameClient;
