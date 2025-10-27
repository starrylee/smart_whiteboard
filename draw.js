/**
 * 绘图功能模块
 */

class DrawManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.currentTool = 'pencil';
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;
        this.startX = 0;
        this.startY = 0;
        this.tempCanvas = document.createElement('canvas');
        this.tempCtx = this.tempCanvas.getContext('2d');
        this.color = '#000000';
        this.lineWidth = 3;
        this.textInput = document.getElementById('textInput');
        this.actionHistory = [];
        this.historyIndex = -1;
        this.drawingEvents = Utils.createEventEmitter();
        
        // 初始化临时画布
        this.resizeTempCanvas();
        window.addEventListener('resize', () => this.resizeTempCanvas());
        
        // 绑定事件
        this.bindEvents();
    }
    
    // 初始化画布尺寸
    initCanvasSize() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
        this.resizeTempCanvas();
    }
    
    // 调整临时画布尺寸
    resizeTempCanvas() {
        this.tempCanvas.width = this.canvas.width;
        this.tempCanvas.height = this.canvas.height;
    }
    
    // 绑定事件
    bindEvents() {
        // 鼠标事件
        this.canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', Utils.throttle(this.handleMouseMove.bind(this), 16));
        this.canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
        this.canvas.addEventListener('mouseout', this.handleMouseUp.bind(this));
        
        // 触摸事件（移动设备支持）
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMouseDown(touch);
        });
        
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMouseMove(touch);
        });
        
        this.canvas.addEventListener('touchend', this.handleMouseUp.bind(this));
        
        // 文本输入事件
        this.textInput.addEventListener('blur', this.handleTextBlur.bind(this));
        this.textInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.textInput.blur();
            }
        });
    }
    
    // 设置当前工具
    setTool(tool) {
        this.currentTool = tool;
        this.updateCursor();
    }
    
    // 设置颜色
    setColor(color) {
        this.color = color;
    }
    
    // 设置线条宽度
    setLineWidth(width) {
        this.lineWidth = width;
        this.updateCursor();
    }
    
    // 更新光标样式
    updateCursor() {
        if (this.currentTool === 'eraser') {
            this.canvas.style.cursor = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${this.lineWidth * 2}' height='${this.lineWidth * 2}' viewBox='0 0 ${this.lineWidth * 2} ${this.lineWidth * 2}'%3E%3Crect width='${this.lineWidth * 2}' height='${this.lineWidth * 2}' fill='white' stroke='black' stroke-width='1'/%3E%3C/svg%3E") ${this.lineWidth} ${this.lineWidth}, auto`;
        } else {
            this.canvas.style.cursor = 'crosshair';
        }
    }
    
    // 处理鼠标按下
    handleMouseDown(e) {
        const coords = Utils.normalizeCoordinates(this.canvas, e.clientX, e.clientY);
        this.isDrawing = true;
        this.lastX = coords.x;
        this.lastY = coords.y;
        this.startX = coords.x;
        this.startY = coords.y;
        
        if (this.currentTool === 'text') {
            this.startTextInput(coords.x, coords.y);
        }
    }
    
    // 处理鼠标移动
    handleMouseMove(e) {
        if (!this.isDrawing || this.currentTool === 'text') return;
        
        const coords = Utils.normalizeCoordinates(this.canvas, e.clientX, e.clientY);
        
        switch (this.currentTool) {
            case 'pencil':
                this.drawLine(this.lastX, this.lastY, coords.x, coords.y);
                break;
            case 'eraser':
                this.eraseLine(this.lastX, this.lastY, coords.x, coords.y);
                break;
            case 'shape-rect':
            case 'shape-circle':
            case 'shape-line':
                this.drawTemporaryShape(coords.x, coords.y);
                break;
        }
        
        this.lastX = coords.x;
        this.lastY = coords.y;
    }
    
    // 处理鼠标释放
    handleMouseUp(e) {
        if (!this.isDrawing) return;
        this.isDrawing = false;
        
        if (this.currentTool === 'shape-rect' || this.currentTool === 'shape-circle' || this.currentTool === 'shape-line') {
            const coords = Utils.normalizeCoordinates(this.canvas, e.clientX, e.clientY);
            this.drawShape(this.startX, this.startY, coords.x, coords.y);
            this.clearTempCanvas();
        }
    }
    
    // 绘制线条
    drawLine(x1, y1, x2, y2) {
        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);
        this.ctx.lineTo(x2, y2);
        this.ctx.strokeStyle = this.color;
        this.ctx.lineWidth = this.lineWidth;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.stroke();
        
        // 记录操作
        this.recordAction({
            type: 'line',
            x1, y1, x2, y2,
            color: this.color,
            lineWidth: this.lineWidth
        });
    }
    
    // 橡皮擦功能
    eraseLine(x1, y1, x2, y2) {
        this.ctx.globalCompositeOperation = 'destination-out';
        this.drawLine(x1, y1, x2, y2);
        this.ctx.globalCompositeOperation = 'source-over';
    }
    
    // 绘制临时形状（拖动时预览）
    drawTemporaryShape(x2, y2) {
        this.clearTempCanvas();
        
        this.tempCtx.strokeStyle = this.color;
        this.tempCtx.lineWidth = this.lineWidth;
        this.tempCtx.lineCap = 'round';
        this.tempCtx.lineJoin = 'round';
        
        this.tempCtx.beginPath();
        
        switch (this.currentTool) {
            case 'shape-rect':
                this.tempCtx.rect(
                    Math.min(this.startX, x2),
                    Math.min(this.startY, y2),
                    Math.abs(x2 - this.startX),
                    Math.abs(y2 - this.startY)
                );
                break;
            case 'shape-circle':
                const radius = Utils.calculateDistance(this.startX, this.startY, x2, y2);
                this.tempCtx.arc(this.startX, this.startY, radius, 0, Math.PI * 2);
                break;
            case 'shape-line':
                this.tempCtx.moveTo(this.startX, this.startY);
                this.tempCtx.lineTo(x2, y2);
                break;
        }
        
        this.tempCtx.stroke();
        
        // 在主画布上绘制临时形状
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.drawImage(this.tempCanvas, 0, 0);
    }
    
    // 绘制最终形状
    drawShape(x1, y1, x2, y2) {
        this.ctx.strokeStyle = this.color;
        this.ctx.lineWidth = this.lineWidth;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        this.ctx.beginPath();
        
        let shapeData;
        
        switch (this.currentTool) {
            case 'shape-rect':
                const rectX = Math.min(x1, x2);
                const rectY = Math.min(y1, y2);
                const rectWidth = Math.abs(x2 - x1);
                const rectHeight = Math.abs(y2 - y1);
                this.ctx.rect(rectX, rectY, rectWidth, rectHeight);
                shapeData = { type: 'rect', x: rectX, y: rectY, width: rectWidth, height: rectHeight };
                break;
            case 'shape-circle':
                const radius = Utils.calculateDistance(x1, y1, x2, y2);
                this.ctx.arc(x1, y1, radius, 0, Math.PI * 2);
                shapeData = { type: 'circle', x: x1, y: y1, radius };
                break;
            case 'shape-line':
                this.ctx.moveTo(x1, y1);
                this.ctx.lineTo(x2, y2);
                shapeData = { type: 'line', x1, y1, x2, y2 };
                break;
        }
        
        this.ctx.stroke();
        
        // 记录操作
        this.recordAction(Utils.mergeObjects(shapeData, {
            color: this.color,
            lineWidth: this.lineWidth
        }));
    }
    
    // 开始文本输入
    startTextInput(x, y) {
        this.textInput.style.display = 'block';
        this.textInput.style.left = `${x}px`;
        this.textInput.style.top = `${y}px`;
        this.textInput.style.color = this.color;
        this.textInput.style.fontSize = `${this.lineWidth * 2}px`;
        this.textInput.value = '';
        this.textInput.focus();
    }
    
    // 处理文本输入完成
    handleTextBlur() {
        const text = this.textInput.value.trim();
        if (text) {
            const rect = this.textInput.getBoundingClientRect();
            const canvasRect = this.canvas.getBoundingClientRect();
            const x = rect.left - canvasRect.left;
            const y = rect.top - canvasRect.top;
            
            this.drawText(text, x, y);
        }
        
        this.textInput.style.display = 'none';
    }
    
    // 绘制文本
    drawText(text, x, y) {
        this.ctx.font = `${this.lineWidth * 2}px sans-serif`;
        this.ctx.fillStyle = this.color;
        this.ctx.fillText(text, x, y + this.lineWidth * 1.5);
        
        // 记录操作
        this.recordAction({
            type: 'text',
            text,
            x, y,
            color: this.color,
            fontSize: this.lineWidth * 2
        });
    }
    
    // 清空画布
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.clearTempCanvas();
        
        // 记录操作
        this.recordAction({ type: 'clear' });
    }
    
    // 清空临时画布
    clearTempCanvas() {
        this.tempCtx.clearRect(0, 0, this.tempCanvas.width, this.tempCanvas.height);
    }
    
    // 记录操作历史
    recordAction(action) {
        const fullAction = Utils.mergeObjects(action, {
            id: Utils.generateId(),
            timestamp: Date.now()
        });
        
        // 如果在历史中间，删除后面的历史
        if (this.historyIndex < this.actionHistory.length - 1) {
            this.actionHistory = this.actionHistory.slice(0, this.historyIndex + 1);
        }
        
        this.actionHistory.push(fullAction);
        this.historyIndex = this.actionHistory.length - 1;
        
        // 触发事件
        this.drawingEvents.emit('action', fullAction);
    }
    
    // 撤销操作
    undo() {
        if (this.historyIndex < 0) return;
        
        const action = this.actionHistory[this.historyIndex];
        this.historyIndex--;
        
        // 重新绘制所有操作
        this.redrawCanvas();
    }
    
    // 重做操作
    redo() {
        if (this.historyIndex >= this.actionHistory.length - 1) return;
        
        this.historyIndex++;
        const action = this.actionHistory[this.historyIndex];
        this.applyAction(action);
    }
    
    // 重新绘制整个画布
    redrawCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        for (let i = 0; i <= this.historyIndex; i++) {
            this.applyAction(this.actionHistory[i]);
        }
    }
    
    // 应用单个操作
    applyAction(action) {
        if (!Utils.validateDrawAction(action)) return;
        
        switch (action.type) {
            case 'line':
                this.ctx.beginPath();
                this.ctx.moveTo(action.x1, action.y1);
                this.ctx.lineTo(action.x2, action.y2);
                this.ctx.strokeStyle = action.color;
                this.ctx.lineWidth = action.lineWidth;
                this.ctx.stroke();
                break;
            case 'rect':
                this.ctx.beginPath();
                this.ctx.rect(action.x, action.y, action.width, action.height);
                this.ctx.strokeStyle = action.color;
                this.ctx.lineWidth = action.lineWidth;
                this.ctx.stroke();
                break;
            case 'circle':
                this.ctx.beginPath();
                this.ctx.arc(action.x, action.y, action.radius, 0, Math.PI * 2);
                this.ctx.strokeStyle = action.color;
                this.ctx.lineWidth = action.lineWidth;
                this.ctx.stroke();
                break;
            case 'text':
                this.ctx.font = `${action.fontSize}px sans-serif`;
                this.ctx.fillStyle = action.color;
                this.ctx.fillText(action.text, action.x, action.y + action.fontSize * 0.75);
                break;
            case 'clear':
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                break;
        }
    }
    
    // 导出画布数据
    exportCanvasData() {
        return {
            width: this.canvas.width,
            height: this.canvas.height,
            actionHistory: this.actionHistory
        };
    }
    
    // 导入画布数据
    importCanvasData(data) {
        if (!data || !data.actionHistory) return;
        
        this.canvas.width = data.width || this.canvas.width;
        this.canvas.height = data.height || this.canvas.height;
        this.resizeTempCanvas();
        
        this.actionHistory = data.actionHistory;
        this.historyIndex = data.actionHistory.length - 1;
        this.redrawCanvas();
    }
}

// 导出DrawManager类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DrawManager;
}