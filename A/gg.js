
// Thay thế YOUR_API_KEY_HERE bằng khóa API của bạn
const GEMINI_API_KEY = 'AIzaSyBe4Ww12u1Ea6ry0XaKdnnLq7c6SkTjDl4';

// Lưu trữ danh sách cuộc trò chuyện
let conversations = JSON.parse(localStorage.getItem('conversations')) || [];
let currentConversationId = null;

document.addEventListener('DOMContentLoaded', () => {
    const chatBox = document.getElementById('chat-box');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const newChatBtn = document.getElementById('new-chat');
    const chatList = document.getElementById('chat-list');
    const welcomeMessage = document.getElementById('welcome-message');
    const confirmationModal = document.getElementById('confirmation-modal');
    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
    let conversationIdToDelete = null; // Biến tạm để lưu ID

    // Tải danh sách cuộc trò chuyện
    renderChatList();

    // Xử lý khi gửi tin nhắn
    sendBtn.addEventListener('click', sendMessage);
    userInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });

    // Tạo cuộc trò chuyện mới
    newChatBtn.addEventListener('click', () => {
        const newConversation = {
            id: Date.now(),
            messages: [],
        };
        conversations.push(newConversation);
        currentConversationId = newConversation.id;
        saveConversations();
        renderChatList();
        loadConversation(newConversation.id);
        welcomeMessage.style.display = 'none';
        chatBox.style.display = 'block';
    });

    // Xử lý khi click vào nút "Xóa" trong hộp thoại
    confirmDeleteBtn.addEventListener('click', () => {
        conversations = conversations.filter((c) => c.id !== conversationIdToDelete);
        saveConversations();
        renderChatList();
        if (currentConversationId === conversationIdToDelete) {
            chatBox.innerHTML = '';
            chatBox.style.display = 'none';
            welcomeMessage.style.display = 'block';
            currentConversationId = null;
        }
        // Ẩn hộp thoại
        confirmationModal.style.display = 'none';
        confirmationModal.classList.remove('near-button');
        conversationIdToDelete = null; // Reset ID
    });

    // Xử lý khi click vào nút "Hủy"
    cancelDeleteBtn.addEventListener('click', () => {
        confirmationModal.style.display = 'none';
        confirmationModal.classList.remove('near-button');
        conversationIdToDelete = null; // Reset ID
    });

    async function sendMessage() {
        const message = userInput.value.trim();
        if (!message) {
            return;
        }

        // Nếu chưa có cuộc trò chuyện nào, tự động tạo mới
        if (currentConversationId === null) {
            const newConversation = {
                id: Date.now(),
                messages: [],
            };
            conversations.push(newConversation);
            currentConversationId = newConversation.id;
            saveConversations();
            renderChatList();
            welcomeMessage.style.display = 'none';
            chatBox.style.display = 'block';
        }

        const conversation = conversations.find((c) => c.id === currentConversationId);
        conversation.messages.push({ sender: 'user', text: message });
        appendMessage('user', message);
        
        userInput.value = ''; // Xóa tin nhắn ngay lập tức

        // Hiển thị một tin nhắn "Đang gõ..." hoặc biểu tượng chờ
        appendMessage('gigi', '...');
        
        try {
            const response = await getGeminiResponse(conversation.messages);
            // Xóa tin nhắn "Đang gõ..." và thay bằng phản hồi thực tế
            chatBox.lastChild.textContent = response; 
            conversation.messages.push({ sender: 'gigi', text: response });
            saveConversations();
        } catch (error) {
            console.error('Lỗi khi kết nối với AI:', error);
            // Thay tin nhắn "Đang gõ..." bằng thông báo lỗi
            chatBox.lastChild.textContent = 'Xin lỗi, mình không thể kết nối được lúc này. Vui lòng thử lại sau.';
        }

        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function appendMessage(sender, text) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message', sender === 'user' ? 'user-message' : 'gigi-message');
        messageDiv.textContent = text;
        chatBox.appendChild(messageDiv);
    }

    // Hàm này sẽ gọi API của Gemini để lấy phản hồi thông minh
    async function getGeminiResponse(messages) {
        const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`;
        
        // Chuyển đổi định dạng cuộc trò chuyện sang định dạng mà API hiểu
        const history = messages.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }]
        }));

        const requestBody = {
            contents: history
        };

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });

        const data = await response.json();
        
        // Trích xuất câu trả lời từ phản hồi của API
        if (data.candidates && data.candidates[0] && data.candidates[0].content) {
            return data.candidates[0].content.parts[0].text;
        } else {
            throw new Error('Không nhận được phản hồi từ AI.');
        }
    }

    function renderChatList() {
        chatList.innerHTML = '';
        conversations.forEach((conv, index) => {
            const li = document.createElement('li');
            li.classList.add('chat-item');

            const span = document.createElement('span');
            span.textContent = `Cuộc trò chuyện ${index + 1}`;
            span.addEventListener('click', () => loadConversation(conv.id));

            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = 'Xóa';
            deleteBtn.addEventListener('click', (event) => {
                event.stopPropagation(); // Ngăn chặn sự kiện click lan truyền đến span
                deleteConversation(conv.id, event);
            });

            li.appendChild(span);
            li.appendChild(deleteBtn);
            chatList.appendChild(li);
        });
    }

    function loadConversation(id) {
        currentConversationId = id;
        chatBox.innerHTML = '';
        const conversation = conversations.find((c) => c.id === id);
        if (conversation) {
            conversation.messages.forEach((msg) => {
                appendMessage(msg.sender, msg.text);
            });
        }
        welcomeMessage.style.display = 'none';
        chatBox.style.display = 'block';
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function deleteConversation(id, event) {
        // Lưu ID của cuộc trò chuyện cần xóa vào biến tạm
        conversationIdToDelete = id;

        // Lấy vị trí của nút Xóa
        const deleteButton = event.target;
        const rect = deleteButton.getBoundingClientRect();

        // Đặt vị trí của modal
        confirmationModal.style.top = `${rect.bottom + 5}px`;
        confirmationModal.style.left = `${rect.left}px`;

        // Hiển thị modal
        confirmationModal.classList.add('near-button');
        confirmationModal.style.display = 'flex';
    }

    function saveConversations() {
        localStorage.setItem('conversations', JSON.stringify(conversations));
    }
});