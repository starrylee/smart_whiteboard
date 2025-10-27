/**
 * 智能协作白板应用主入口
 */

class WhiteboardApp {
    constructor() {
        // 获取DOM元素
        this.canvas = document.getElementById('whiteboard');
        this.toolButtons = document.querySelectorAll('.tool-button');
        this.colorPicker = document.getElementById('colorPicker');
        this.lineWidthSlider = document.getElementById('lineWidth');
        this.lineWidthValue = document.getElementById('lineWidthValue');
        this.clearButton = document.getElementById('clear');
        
        // 初始化模块
        this.drawManager = null;
        this.collaborationManager = null;
        
        // 初始化应用
        this.init();
    }
    
    // 初始化应用
    init() {
        // 确保DOM加载完成
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', this.initializeApp.bind(this));
        } else {
            this.initializeApp();
        }
    }
    
    // 初始化应用组件
    initializeApp() {
        try {
            // 初始化绘图管理器
            this.drawManager = new DrawManager(this.canvas);
            this.drawManager.initCanvasSize();
            
            // 初始化协作管理器
            this.collaborationManager = new CollaborationManager(this.drawManager);
            
            // 绑定UI事件
            this.bindEvents();
            
            // 加载保存的画布数据
            this.loadSavedData();
            
            // 监听窗口大小变化
            window.addEventListener('resize', Utils.debounce(this.handleResize.bind(this), 200));
            
            console.log('智能协作白板初始化完成');
        } catch (error) {
            console.error('初始化应用失败:', error);
            alert('应用初始化失败，请刷新页面重试');
        }
    }
    
    // 绑定UI事件
    bindEvents() {
        // 工具按钮点击事件
        this.toolButtons.forEach(button => {
            button.addEventListener('click', () => this.handleToolSelect(button));
        });
        
        // 颜色选择器事件
        this.colorPicker.addEventListener('input', () => {
            this.drawManager.setColor(this.colorPicker.value);
        });
        
        // 线条宽度滑块事件
        this.lineWidthSlider.addEventListener('input', () => {
            const width = parseInt(this.lineWidthSlider.value);
            this.lineWidthValue.textContent = width;
            this.drawManager.setLineWidth(width);
        });
        
        // 清空画布按钮事件
        this.clearButton.addEventListener('click', () => {
            if (confirm('确定要清空画布吗？此操作不可撤销。')) {
                this.drawManager.clearCanvas();
            }
        });
        
        // 键盘快捷键
        document.addEventListener('keydown', this.handleKeyDown.bind(this));
        
        // 协作事件监听
        this.collaborationManager.collaborationEvents.on('usersUpdated', this.handleUsersUpdated.bind(this));
    }
    
    // 处理工具选择
    handleToolSelect(button) {
        // 移除所有按钮的active类
        this.toolButtons.forEach(btn => btn.classList.remove('active'));
        
        // 添加当前按钮的active类
        button.classList.add('active');
        
        // 设置当前工具
        const toolId = button.id;
        this.drawManager.setTool(toolId);
        
        // 更新画布光标
        this.drawManager.updateCursor();
    }
    
    // 处理键盘快捷键
    handleKeyDown(e) {
        // 防止在输入框中触发快捷键
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }
        
        switch (e.key.toLowerCase()) {
            case '1':
                this.activateTool('pencil');
                break;
            case '2':
                this.activateTool('eraser');
                break;
            case '3':
                this.activateTool('shape-rect');
                break;
            case '4':
                this.activateTool('shape-circle');
                break;
            case '5':
                this.activateTool('shape-line');
                break;
            case '6':
                this.activateTool('text');
                break;
            case 'backspace':
                e.preventDefault();
                if (e.ctrlKey || e.metaKey) {
                    this.drawManager.undo();
                }
                break;
            case 'y':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    this.drawManager.redo();
                }
                break;
            case 'z':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    if (e.shiftKey) {
                        this.drawManager.redo();
                    } else {
                        this.drawManager.undo();
                    }
                }
                break;
        }
    }
    
    // 激活指定工具
    activateTool(toolId) {
        const button = document.getElementById(toolId);
        if (button) {
            this.handleToolSelect(button);
        }
    }
    
    // 处理窗口大小变化
    handleResize() {
        // 保存当前画布数据
        const canvasData = this.drawManager.exportCanvasData();
        
        // 调整画布大小
        this.drawManager.initCanvasSize();
        
        // 重新绘制内容
        this.drawManager.importCanvasData(canvasData);
        
        // 保存调整后的数据
        this.saveCanvasData();
    }
    
    // 加载保存的数据
    loadSavedData() {
        const savedData = Utils.loadCanvasData();
        if (savedData) {
            try {
                this.drawManager.importCanvasData(savedData);
                console.log('成功加载保存的画布数据');
            } catch (error) {
                console.error('加载保存数据失败:', error);
            }
        }
    }
    
    // 保存画布数据
    saveCanvasData() {
        const canvasData = this.drawManager.exportCanvasData();
        Utils.saveCanvasData(canvasData);
    }
    
    // 处理用户列表更新
    handleUsersUpdated(users) {
        // 更新文档标题，显示在线用户数量
        document.title = `智能协作白板 (${users.length} 人在线)`;
    }
    
    // 获取应用状态
    getAppState() {
        return {
            currentTool: this.drawManager.currentTool,
            color: this.drawManager.color,
            lineWidth: this.drawManager.lineWidth,
            onlineUsers: this.collaborationManager.getOnlineUserCount(),
            actionCount: this.drawManager.actionHistory.length
        };
    }
    
    // 重置应用
    resetApp() {
        if (confirm('确定要重置应用吗？所有数据将会丢失。')) {
            // 清空画布
            this.drawManager.clearCanvas();
            
            // 清空本地存储
            localStorage.removeItem('whiteboardCanvasData');
            
            // 重置工具
            this.activateTool('pencil');
            this.colorPicker.value = '#000000';
            this.lineWidthSlider.value = 3;
            this.lineWidthValue.textContent = 3;
            
            // 更新设置
            this.drawManager.setColor('#000000');
            this.drawManager.setLineWidth(3);
        }
    }
}

// 当DOM加载完成后初始化应用
let app;
window.addEventListener('DOMContentLoaded', () => {
    try {
        app = new WhiteboardApp();
        // 暴露到全局，方便调试
        window.whiteboardApp = app;
    } catch (error) {
        console.error('应用启动失败:', error);
    }
});

// 定期自动保存
setInterval(() => {
    if (app) {
        app.saveCanvasData();
    }
}, 30000); // 每30秒自动保存一次

// 页面关闭前保存
window.addEventListener('beforeunload', () => {
    if (app) {
        app.saveCanvasData();
    }
});