/**
 * 协作功能模块
 * 使用localStorage作为模拟的实时通信媒介
 */

class CollaborationManager {
    constructor(drawManager) {
        this.drawManager = drawManager;
        this.user = Utils.getUserInfo();
        this.users = new Map(); // 存储其他用户信息
        this.cursorElements = new Map(); // 存储其他用户的光标元素
        this.broadcastInterval = null;
        this.cursorPosition = { x: 0, y: 0 };
        this.lastBroadcastTime = 0;
        this.broadcastDelay = 100; // 广播延迟（毫秒）
        this.collaborationEvents = Utils.createEventEmitter();
        
        // 初始化协作功能
        this.init();
    }
    
    // 初始化
    init() {
        // 注册自己为在线用户
        this.registerUser();
        
        // 监听localStorage变化，模拟实时通信
        window.addEventListener('storage', this.handleStorageChange.bind(this));
        
        // 监听画布鼠标移动，更新光标位置
        this.drawManager.canvas.addEventListener('mousemove', this.updateCursorPosition.bind(this));
        
        // 监听画布鼠标离开
        this.drawManager.canvas.addEventListener('mouseout', this.handleMouseOut.bind(this));
        
        // 监听绘图操作
        this.drawManager.drawingEvents.on('action', this.broadcastAction.bind(this));
        
        // 定期广播自己的在线状态
        this.startBroadcasting();
        
        // 定期清理离线用户
        setInterval(this.cleanupOfflineUsers.bind(this), 5000);
        
        // 页面关闭时清理
        window.addEventListener('beforeunload', this.cleanup.bind(this));
    }
    
    // 注册用户
    registerUser() {
        const userData = {
            id: this.user.id,
            name: this.user.name,
            color: this.user.color,
            lastSeen: Date.now()
        };
        
        // 存储到localStorage
        try {
            localStorage.setItem(`user_${this.user.id}`, JSON.stringify(userData));
            // 触发用户列表更新事件
            this.updateUserList();
        } catch (error) {
            console.error('注册用户失败:', error);
        }
    }
    
    // 更新用户列表
    updateUserList() {
        const userListElement = document.getElementById('userList');
        if (!userListElement) return;
        
        // 清空用户列表
        userListElement.innerHTML = '';
        
        // 添加自己到列表顶部
        this.addUserToUI(this.user);
        
        // 添加其他用户
        this.users.forEach(user => {
            this.addUserToUI(user);
        });
        
        // 触发用户列表更新事件
        this.collaborationEvents.emit('usersUpdated', [this.user, ...Array.from(this.users.values())]);
    }
    
    // 添加用户到UI
    addUserToUI(user) {
        const userListElement = document.getElementById('userList');
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        userItem.innerHTML = `
            <div class="user-avatar" style="background-color: ${user.color}">
                ${Utils.getUserInitial(user.name)}
            </div>
            <span class="user-name">${user.name}</span>
        `;
        userListElement.appendChild(userItem);
    }
    
    // 开始广播用户状态
    startBroadcasting() {
        this.broadcastInterval = setInterval(() => {
            this.broadcastUserStatus();
        }, 3000); // 每3秒广播一次状态
    }
    
    // 广播用户状态
    broadcastUserStatus() {
        const userData = {
            id: this.user.id,
            name: this.user.name,
            color: this.user.color,
            lastSeen: Date.now(),
            cursorPosition: this.cursorPosition
        };
        
        try {
            localStorage.setItem(`user_${this.user.id}`, JSON.stringify(userData));
        } catch (error) {
            console.error('广播用户状态失败:', error);
        }
    }
    
    // 更新光标位置
    updateCursorPosition(e) {
        const rect = this.drawManager.canvas.getBoundingClientRect();
        this.cursorPosition = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
        
        // 限制光标位置广播频率
        const now = Date.now();
        if (now - this.lastBroadcastTime > this.broadcastDelay) {
            this.broadcastCursorPosition();
            this.lastBroadcastTime = now;
        }
    }
    
    // 广播光标位置
    broadcastCursorPosition() {
        const cursorData = {
            userId: this.user.id,
            position: this.cursorPosition,
            timestamp: Date.now()
        };
        
        try {
            localStorage.setItem(`cursor_${this.user.id}`, JSON.stringify(cursorData));
        } catch (error) {
            console.error('广播光标位置失败:', error);
        }
    }
    
    // 处理鼠标离开
    handleMouseOut() {
        // 隐藏光标
        try {
            localStorage.setItem(`cursor_${this.user.id}`, JSON.stringify({
                userId: this.user.id,
                position: null,
                timestamp: Date.now()
            }));
        } catch (error) {
            console.error('处理鼠标离开失败:', error);
        }
    }
    
    // 广播绘图操作
    broadcastAction(action) {
        const actionData = Utils.mergeObjects(action, {
            userId: this.user.id,
            userName: this.user.name,
            timestamp: Date.now()
        });
        
        try {
            // 使用时间戳作为键，避免覆盖
            const key = `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            localStorage.setItem(key, JSON.stringify(actionData));
            
            // 记录操作到历史
            this.addToHistory(actionData);
            
            // 1秒后清理这个操作（已经被其他用户接收）
            setTimeout(() => {
                try {
                    localStorage.removeItem(key);
                } catch (error) {
                    console.error('清理操作数据失败:', error);
                }
            }, 1000);
        } catch (error) {
            console.error('广播操作失败:', error);
        }
    }
    
    // 处理存储变化（模拟接收消息）
    handleStorageChange(e) {
        // 忽略自己的操作
        if (e.key.startsWith(`user_${this.user.id}`) || 
            e.key.startsWith(`cursor_${this.user.id}`) ||
            (e.key.startsWith('action_') && e.newValue && JSON.parse(e.newValue).userId === this.user.id)) {
            return;
        }
        
        try {
            const value = e.newValue ? JSON.parse(e.newValue) : null;
            
            if (e.key.startsWith('user_')) {
                this.handleUserUpdate(e.key, value);
            } else if (e.key.startsWith('cursor_')) {
                this.handleCursorUpdate(e.key, value);
            } else if (e.key.startsWith('action_')) {
                this.handleActionUpdate(value);
            }
        } catch (error) {
            console.error('处理存储变化失败:', error);
        }
    }
    
    // 处理用户更新
    handleUserUpdate(key, userData) {
        if (!userData) {
            // 用户离线，从列表中移除
            const userId = key.replace('user_', '');
            this.users.delete(userId);
            this.removeRemoteCursor(userId);
        } else {
            // 用户在线或更新
            const userId = userData.id;
            if (userId !== this.user.id) {
                this.users.set(userId, userData);
            }
        }
        
        // 更新用户列表
        this.updateUserList();
    }
    
    // 处理光标更新
    handleCursorUpdate(key, cursorData) {
        if (!cursorData) return;
        
        const userId = cursorData.userId;
        if (userId === this.user.id) return;
        
        if (cursorData.position) {
            this.updateRemoteCursor(userId, cursorData.position);
        } else {
            this.hideRemoteCursor(userId);
        }
    }
    
    // 处理操作更新
    handleActionUpdate(actionData) {
        if (!actionData || actionData.userId === this.user.id) return;
        
        // 应用接收到的操作
        this.drawManager.applyAction(actionData);
        
        // 添加到历史记录
        this.addToHistory(actionData);
    }
    
    // 更新远程用户光标
    updateRemoteCursor(userId, position) {
        const user = this.users.get(userId);
        if (!user) return;
        
        let cursorElement = this.cursorElements.get(userId);
        
        if (!cursorElement) {
            // 创建新的光标元素
            cursorElement = this.createRemoteCursor(userId, user);
            this.cursorElements.set(userId, cursorElement);
        }
        
        // 更新光标位置
        cursorElement.style.left = `${position.x}px`;
        cursorElement.style.top = `${position.y}px`;
        
        // 显示光标
        cursorElement.style.display = 'block';
    }
    
    // 创建远程用户光标
    createRemoteCursor(userId, user) {
        const cursor = document.createElement('div');
        cursor.className = 'cursor';
        cursor.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                <path d="M2,2 L18,2 L18,6 L14,6 L14,18 L10,14 L6,18 L6,6 L2,6 Z" fill="${user.color}" opacity="0.7"/>
            </svg>
            <div class="cursor-name" style="background-color: ${user.color}">${user.name}</div>
        `;
        
        cursor.style.position = 'absolute';
        cursor.style.pointerEvents = 'none';
        cursor.style.zIndex = '80';
        cursor.style.transform = 'translate(-50%, -50%)';
        
        this.drawManager.canvas.parentElement.appendChild(cursor);
        return cursor;
    }
    
    // 隐藏远程用户光标
    hideRemoteCursor(userId) {
        const cursorElement = this.cursorElements.get(userId);
        if (cursorElement) {
            cursorElement.style.display = 'none';
        }
    }
    
    // 移除远程用户光标
    removeRemoteCursor(userId) {
        const cursorElement = this.cursorElements.get(userId);
        if (cursorElement) {
            cursorElement.remove();
            this.cursorElements.delete(userId);
        }
    }
    
    // 添加操作到历史记录
    addToHistory(actionData) {
        const historyListElement = document.getElementById('historyList');
        if (!historyListElement) return;
        
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        let actionText = '';
        switch (actionData.type) {
            case 'line':
                actionText = '绘制了线条';
                break;
            case 'rect':
                actionText = '绘制了矩形';
                break;
            case 'circle':
                actionText = '绘制了圆形';
                break;
            case 'text':
                actionText = `添加了文本: "${actionData.text.substring(0, 20)}${actionData.text.length > 20 ? '...' : ''}"`;
                break;
            case 'clear':
                actionText = '清空了画布';
                break;
            default:
                actionText = '执行了操作';
        }
        
        historyItem.textContent = `${actionData.userName} ${actionText} [${Utils.formatTime(actionData.timestamp)}]`;
        
        // 添加到历史记录顶部
        historyListElement.insertBefore(historyItem, historyListElement.firstChild);
        
        // 限制历史记录数量
        if (historyListElement.children.length > 50) {
            historyListElement.removeChild(historyListElement.lastChild);
        }
    }
    
    // 清理离线用户
    cleanupOfflineUsers() {
        const now = Date.now();
        const offlineThreshold = 10000; // 10秒未活动视为离线
        
        // 检查所有用户
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('user_')) {
                try {
                    const userData = JSON.parse(localStorage.getItem(key));
                    if (userData && userData.id !== this.user.id && 
                        (now - userData.lastSeen > offlineThreshold)) {
                        // 用户离线，移除
                        localStorage.removeItem(key);
                        localStorage.removeItem(`cursor_${userData.id}`);
                    }
                } catch (error) {
                    console.error('检查用户状态失败:', error);
                }
            }
        });
    }
    
    // 获取在线用户数量
    getOnlineUserCount() {
        return 1 + this.users.size;
    }
    
    // 清理资源
    cleanup() {
        // 停止广播
        if (this.broadcastInterval) {
            clearInterval(this.broadcastInterval);
        }
        
        // 标记为离线
        try {
            localStorage.removeItem(`user_${this.user.id}`);
            localStorage.removeItem(`cursor_${this.user.id}`);
        } catch (error) {
            console.error('清理用户数据失败:', error);
        }
        
        // 移除所有光标元素
        this.cursorElements.forEach(element => {
            element.remove();
        });
        this.cursorElements.clear();
    }
}

// 导出CollaborationManager类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CollaborationManager;
}