/**
 * urknows Plugin - 公共 JavaScript 工具函数
 */

// VSCode API
const vscode = acquireVsCodeApi();

/**
 * 显示消息提示
 */
function showMessage(text, type = 'info', duration = 3000) {
    const messageEl = document.createElement('div');
    messageEl.className = `message message-${type}`;
    messageEl.textContent = text;
    messageEl.setAttribute('role', 'alert');
    messageEl.setAttribute('aria-live', 'polite');
    
    document.body.appendChild(messageEl);
    
    setTimeout(() => {
        messageEl.style.opacity = '0';
        messageEl.style.transform = 'translateY(-10px)';
        setTimeout(() => messageEl.remove(), 300);
    }, duration);
    
    return messageEl;
}

/**
 * 显示错误消息
 */
function showError(text, duration = 5000) {
    return showMessage(text, 'error', duration);
}

/**
 * 显示成功消息
 */
function showSuccess(text, duration = 3000) {
    return showMessage(text, 'success', duration);
}

/**
 * 显示警告消息
 */
function showWarning(text, duration = 4000) {
    return showMessage(text, 'warning', duration);
}

/**
 * 显示加载状态
 */
function showLoading(container, text = '加载中...') {
    const loadingEl = document.createElement('div');
    loadingEl.className = 'loading-overlay active';
    loadingEl.setAttribute('role', 'status');
    loadingEl.setAttribute('aria-live', 'polite');
    loadingEl.setAttribute('aria-label', text);
    loadingEl.innerHTML = `
        <div class="loading-spinner"></div>
    `;
    
    if (container) {
        container.appendChild(loadingEl);
    } else {
        document.body.appendChild(loadingEl);
    }
    
    return loadingEl;
}

/**
 * 隐藏加载状态
 */
function hideLoading(loadingEl) {
    if (loadingEl) {
        loadingEl.classList.remove('active');
        setTimeout(() => loadingEl.remove(), 300);
    }
}

/**
 * 格式化时间
 */
function formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes} 分钟前`;
    if (hours < 24) return `${hours} 小时前`;
    if (days < 7) return `${days} 天前`;
    return date.toLocaleDateString('zh-CN');
}

/**
 * 格式化时长
 */
function formatDuration(ms) {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
}

/**
 * 获取状态文本
 */
function getStatusText(status) {
    const statusMap = {
        'pending': '等待中',
        'running': '运行中',
        'success': '成功',
        'failed': '失败',
        'cancelled': '已取消'
    };
    return statusMap[status] || status;
}

/**
 * 获取状态类名
 */
function getStatusClass(status) {
    return `status-${status}`;
}

/**
 * 验证 URL
 */
function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}

/**
 * 验证 API Key 格式
 */
function isValidApiKey(key) {
    return key && key.length > 10 && (key.startsWith('sk-') || key.startsWith('sk_'));
}

/**
 * 防抖函数
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * 节流函数
 */
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

/**
 * 发送消息到扩展
 */
function postMessage(type, data = {}) {
    vscode.postMessage({ type, data });
}

/**
 * 监听扩展消息
 */
function onMessage(callback) {
    window.addEventListener('message', event => {
        callback(event.data);
    });
}

/**
 * 创建骨架屏
 */
function createSkeleton(type = 'text', count = 1) {
    const skeletons = [];
    for (let i = 0; i < count; i++) {
        const skeleton = document.createElement('div');
        skeleton.className = `skeleton skeleton-${type}`;
        skeletons.push(skeleton);
    }
    return skeletons;
}

/**
 * 键盘导航支持
 */
function setupKeyboardNavigation(container) {
    const focusableElements = container.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    
    focusableElements.forEach((el, index) => {
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && el.tagName === 'BUTTON') {
                e.preventDefault();
                el.click();
            }
        });
    });
}

/**
 * 添加 ARIA 标签
 */
function setAriaLabel(element, label) {
    element.setAttribute('aria-label', label);
}

/**
 * 设置表单验证
 */
function setupFormValidation(form) {
    const inputs = form.querySelectorAll('input[required], select[required]');
    
    inputs.forEach(input => {
        const formGroup = input.closest('.form-group');
        
        // 实时验证
        input.addEventListener('blur', () => {
            validateInput(input, formGroup);
        });
        
        input.addEventListener('input', debounce(() => {
            if (input.value) {
                validateInput(input, formGroup);
            }
        }, 300));
    });
}

/**
 * 验证单个输入
 */
function validateInput(input, formGroup) {
    const errorEl = formGroup?.querySelector('.error-message');
    let isValid = true;
    let errorMessage = '';
    
    // 必填验证
    if (input.hasAttribute('required') && !input.value.trim()) {
        isValid = false;
        errorMessage = '此字段为必填项';
    }
    
    // URL 验证
    if (input.type === 'url' || input.getAttribute('data-type') === 'url') {
        if (input.value && !isValidUrl(input.value)) {
            isValid = false;
            errorMessage = '请输入有效的 URL';
        }
    }
    
    // API Key 验证
    if (input.getAttribute('data-type') === 'apikey') {
        if (input.value && !isValidApiKey(input.value)) {
            isValid = false;
            errorMessage = 'API Key 格式不正确';
        }
    }
    
    // 更新 UI
    if (formGroup) {
        if (isValid) {
            formGroup.classList.remove('has-error');
            if (errorEl) errorEl.textContent = '';
        } else {
            formGroup.classList.add('has-error');
            if (errorEl) errorEl.textContent = errorMessage;
        }
    }
    
    return isValid;
}

/**
 * 验证整个表单
 */
function validateForm(form) {
    const inputs = form.querySelectorAll('input[required], select[required]');
    let isValid = true;
    
    inputs.forEach(input => {
        const formGroup = input.closest('.form-group');
        if (!validateInput(input, formGroup)) {
            isValid = false;
        }
    });
    
    return isValid;
}

/**
 * 导出函数供其他脚本使用
 */
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        vscode,
        showMessage,
        showError,
        showSuccess,
        showWarning,
        showLoading,
        hideLoading,
        formatTime,
        formatDuration,
        getStatusText,
        getStatusClass,
        isValidUrl,
        isValidApiKey,
        debounce,
        throttle,
        postMessage,
        onMessage,
        createSkeleton,
        setupKeyboardNavigation,
        setAriaLabel,
        setupFormValidation,
        validateInput,
        validateForm
    };
}




