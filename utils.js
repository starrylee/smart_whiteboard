/**
 * 工具函数模块
 */

const Utils = {
    // 生成唯一ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },
    
    // 生成随机颜色
    generateRandomColor() {
        const colors = [
            '#1976d2', '#2196f3', '#03a9f4', '#00bcd4', '#009688',
            '#4caf50', '#8bc34a', '#cddc39', '#ffeb3b', '#ffc107',
            '#ff9800', '#ff5722', '#f44336', '#e91e63', '#9c27b0'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    },
    
    // 获取用户信息（从localStorage或创建新用户）
    getUserInfo() {
        let userInfo = localStorage.getItem('whiteboardUserInfo');
        if (!userInfo) {
            userInfo = {
                id: this.generateId(),
                name: `用户${Math.floor(Math.random() * 10000)}`,
                color: this.generateRandomColor()
            };
            localStorage.setItem('whiteboardUserInfo', JSON.stringify(userInfo));
        } else {
            userInfo = JSON.parse(userInfo);
        }
        return userInfo;
    },
    
    // 保存画布数据到localStorage
    saveCanvasData(data) {
        try {
            localStorage.setItem('whiteboardCanvasData', JSON.stringify(data));
        } catch (error) {
            console.error('保存画布数据失败:', error);
        }
    },
    
    // 从localStorage加载画布数据
    loadCanvasData() {
        try {
            const data = localStorage.getItem('whiteboardCanvasData');
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('加载画布数据失败:', error);
            return null;
        }
    },
    
    // 计算两点之间的距离
    calculateDistance(x1, y1, x2, y2) {
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    },
    
    // 规范化坐标（相对于画布）
    normalizeCoordinates(canvas, clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    },
    
    // 节流函数
    throttle(func, delay) {
        let lastCall = 0;
        return function(...args) {
            const now = new Date().getTime();
            if (now - lastCall < delay) {
                return;
            }
            lastCall = now;
            return func(...args);
        };
    },
    
    // 防抖函数
    debounce(func, delay) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), delay);
        };
    },
    
    // 格式化时间
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    },
    
    // 获取用户首字母（用于头像显示）
    getUserInitial(name) {
        return name ? name.charAt(0).toUpperCase() : 'U';
    },
    
    // 验证画布操作数据
    validateDrawAction(action) {
        if (!action || typeof action !== 'object') return false;
        
        const requiredFields = ['type', 'userId', 'timestamp'];
        for (const field of requiredFields) {
            if (!(field in action)) return false;
        }
        
        return true;
    },
    
    // 合并两个对象
    mergeObjects(obj1, obj2) {
        return { ...obj1, ...obj2 };
    },
    
    // 创建事件发射器
    createEventEmitter() {
        const events = {};
        
        return {
            on(event, listener) {
                if (!events[event]) {
                    events[event] = [];
                }
                events[event].push(listener);
                
                // 返回取消监听函数
                return () => {
                    events[event] = events[event].filter(l => l !== listener);
                };
            },
            
            emit(event, ...args) {
                if (events[event]) {
                    events[event].forEach(listener => {
                        try {
                            listener(...args);
                        } catch (error) {
                            console.error(`Error in event listener for '${event}':`, error);
                        }
                    });
                }
            },
            
            removeAllListeners(event) {
                if (event) {
                    delete events[event];
                } else {
                    Object.keys(events).forEach(key => delete events[key]);
                }
            }
        };
    }
};

// 导出Utils对象
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Utils;
}