const API_BASE = '/api';
let currentUser = null;
let currentPosts = [];
let currentEvents = [];

// DOM Elements
const postsContainer = document.getElementById('posts-container');
const eventsContainer = document.getElementById('events-container');
const sidebarEvents = document.getElementById('sidebar-events');
const createPostBtn = document.getElementById('create-post-btn');
const createPostModal = document.getElementById('create-post-modal');
const closePostModal = document.getElementById('close-post-modal');
const cancelPostBtn = document.getElementById('cancel-post');
const postForm = document.getElementById('post-form');
const createEventBtn = document.getElementById('create-event-btn');
const createEventModal = document.getElementById('create-event-modal');
const closeEventModal = document.getElementById('close-event-modal');
const cancelEventBtn = document.getElementById('cancel-event');
const eventForm = document.getElementById('event-form');
const categoryFilter = document.getElementById('category-filter');
const navLinks = document.querySelectorAll('.nav-link');
const contentSections = document.querySelectorAll('.content-section');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    checkAuthStatus().then(() => {
        loadPosts();
        loadEvents();
        setupEventListeners();
    });
});

// Setup event listeners
function setupEventListeners() {
    // Navigation
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = e.target.getAttribute('data-section');
            switchSection(section);
        });
    });

    // Post modal
    createPostBtn.addEventListener('click', (e) => {
        if (!currentUser) {
            e.preventDefault();
            showNotification('Please log in to create posts', 'error');
            window.location.href = '/login';
            return;
        }
        openPostModal();
    });
    closePostModal.addEventListener('click', closePostModalFunc);
    cancelPostBtn.addEventListener('click', closePostModalFunc);
    
    // Event modal
    createEventBtn.addEventListener('click', (e) => {
        if (!currentUser) {
            e.preventDefault();
            showNotification('Please log in to create events', 'error');
            window.location.href = '/login';
            return;
        }
        openEventModal();
    });
    closeEventModal.addEventListener('click', closeEventModalFunc);
    cancelEventBtn.addEventListener('click', closeEventModalFunc);

    // Forms
    postForm.addEventListener('submit', handlePostSubmit);
    eventForm.addEventListener('submit', handleEventSubmit);

    // Filter
    categoryFilter.addEventListener('change', filterPosts);

    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
}

// Section switching
function switchSection(sectionName) {
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('data-section') === sectionName) {
            link.classList.add('active');
        }
    });

    contentSections.forEach(section => {
        section.classList.remove('active');
        if (section.id === `${sectionName}-section`) {
            section.classList.add('active');
        }
    });

    if (sectionName === 'events') {
        loadEvents();
    } else if (sectionName === 'forum') {
        loadPosts();
    }
}

// API Functions
async function loadPosts() {
    try {
        postsContainer.innerHTML = '<div class="loading">Loading posts...</div>';
        const response = await fetch(`${API_BASE}/posts`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const posts = await response.json();
        currentPosts = posts;
        renderPosts(posts);
        updateStats();
    } catch (error) {
        console.error('Error loading posts:', error);
        postsContainer.innerHTML = '<div class="loading">Error loading posts. Please try again.</div>';
    }
}

async function loadEvents() {
    try {
        if (eventsContainer) {
            eventsContainer.innerHTML = '<div class="loading">Loading events...</div>';
        }
        const response = await fetch(`${API_BASE}/events`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const events = await response.json();
        currentEvents = events;
        renderEvents(events);
        renderSidebarEvents(events);
        updateStats();
    } catch (error) {
        console.error('Error loading events:', error);
        if (eventsContainer) {
            eventsContainer.innerHTML = '<div class="loading">Error loading events. Please try again.</div>';
        }
    }
}

async function createPost(postData) {
    try {
        const response = await fetch(`${API_BASE}/posts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(postData)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}. Response: ${errorText}`);
        }
        
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('Error creating post:', error);
        throw error;
    }
}

async function createEvent(eventData) {
    try {
        const response = await fetch(`${API_BASE}/events`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventData)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}. Response: ${errorText}`);
        }
        
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('Error creating event:', error);
        throw error;
    }
}

async function votePost(postId, direction) {
    try {
        const response = await fetch(`${API_BASE}/posts/${postId}/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ direction })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}. Response: ${errorText}`);
        }
        
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('Error voting:', error);
        throw error;
    }
}

// Comment Functions
async function loadComments(postId) {
    try {
        const response = await fetch(`${API_BASE}/posts/${postId}/comments`);
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}. Response: ${errorText}`);
        }
        const comments = await response.json();
        return comments;
    } catch (error) {
        console.error('Error loading comments:', error);
        throw error;
    }
}

async function createComment(commentData) {
    try {
        const response = await fetch(`${API_BASE}/comments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(commentData)
        });
        
        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            const errorText = await response.text();
            throw new Error(`Server returned HTML instead of JSON. Status: ${response.status}. Response: ${errorText.substring(0, 100)}...`);
        }
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('Error creating comment:', error);
        throw error;
    }
}

// Authentication functions
async function checkAuthStatus() {
    try {
        const response = await fetch(`${API_BASE}/check_auth`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        
        if (data.authenticated) {
            currentUser = data.user;
            updateAuthUI();
        } else {
            currentUser = null;
            updateAuthUI();
        }
    } catch (error) {
        console.error('Auth check error:', error);
    }
}

function updateAuthUI() {
    const userMenu = document.getElementById('user-menu');
    const authButtons = document.getElementById('auth-buttons');
    const userAvatar = document.getElementById('user-avatar');
    const userName = document.getElementById('user-name');
    const userRole = document.getElementById('user-role');
    
    if (currentUser) {
        userMenu.style.display = 'flex';
        authButtons.style.display = 'none';
        userAvatar.textContent = currentUser.username.charAt(0).toUpperCase();
        userName.textContent = currentUser.username;
        userRole.textContent = currentUser.role;
    } else {
        userMenu.style.display = 'none';
        authButtons.style.display = 'flex';
    }
}

async function handleLogout() {
    try {
        const response = await fetch(`${API_BASE}/logout`, {
            method: 'POST'
        });
        
        if (response.ok) {
            currentUser = null;
            updateAuthUI();
            showNotification('Logged out successfully', 'success');
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        }
    } catch (error) {
        console.error('Logout error:', error);
        showNotification('Error logging out', 'error');
    }
}

// Rendering Functions
function renderPosts(posts) {
    postsContainer.innerHTML = '';
    
    if (posts.length === 0) {
        postsContainer.innerHTML = '<div class="loading">No posts found. Be the first to create one!</div>';
        return;
    }
    
    posts.forEach(post => {
        const postElement = document.createElement('div');
        postElement.className = 'post';
        postElement.setAttribute('data-post-id', post.id);
        postElement.innerHTML = `
            <div class="post-votes">
                <button class="vote-btn like-btn" onclick="handleVote(${post.id}, 1)" title="Like">
                    <span class="like-icon">👍</span>
                </button>
                <div class="vote-count">${post.votes}</div>
                <button class="vote-btn dislike-btn" onclick="handleVote(${post.id}, -1)" title="Dislike">
                    <span class="dislike-icon">👎</span>
                </button>
            </div>
            <div class="post-content">
                <div class="post-header">
                    <a href="#" class="post-title">${post.title}</a>
                    <span class="post-category ${post.category}">${post.category}</span>
                </div>
                <div class="post-meta">
                    <span>By ${post.author}</span>
                    <span>${formatDate(post.created_at)}</span>
                </div>
                <p>${post.content}</p>
                <div class="post-actions">
                    <button class="post-action comment-btn" onclick="openCommentsModal(${post.id})">
                        <span>💬</span> ${post.comments_count} comments
                    </button>
                    <button class="post-action">
                        <span>↗️</span> Share
                    </button>
                    <button class="post-action">
                        <span>🔖</span> Save
                    </button>
                </div>
            </div>
        `;
        postsContainer.appendChild(postElement);
    });
}

function renderEvents(events) {
    if (!eventsContainer) return;
    
    eventsContainer.innerHTML = '';
    
    if (events.length === 0) {
        eventsContainer.innerHTML = '<div class="loading">No upcoming events. Create one to get started!</div>';
        return;
    }
    
    events.forEach(event => {
        const eventElement = document.createElement('div');
        eventElement.className = 'event-card';
        eventElement.innerHTML = `
            <div class="event-header">
                <h3 class="event-title">${event.title}</h3>
                <div class="event-date">${formatDate(event.date)}</div>
            </div>
            <div class="event-details">
                <p>${event.description}</p>
            </div>
            <div class="event-location">
                <span>📍</span> ${event.location}
            </div>
            <div class="event-meta">
                <small>Organized by: ${event.organizer}</small>
            </div>
        `;
        eventsContainer.appendChild(eventElement);
    });
}

function renderSidebarEvents(events) {
    if (!sidebarEvents) return;
    
    sidebarEvents.innerHTML = '';
    
    const upcomingEvents = events.slice(0, 3);
    
    if (upcomingEvents.length === 0) {
        sidebarEvents.innerHTML = '<p>No upcoming events</p>';
        return;
    }
    
    upcomingEvents.forEach(event => {
        const eventElement = document.createElement('div');
        eventElement.className = 'event-item';
        eventElement.innerHTML = `
            <div class="event-date">${formatDate(event.date)}</div>
            <div class="event-title">${event.title}</div>
            <div class="event-details">${event.location}</div>
        `;
        sidebarEvents.appendChild(eventElement);
    });
}

// Comment Modal Functions
function openCommentsModal(postId) {
    if (!currentUser) {
        showNotification('Please log in to view comments', 'error');
        window.location.href = '/login';
        return;
    }
    
    // Create comments modal if it doesn't exist
    let commentsModal = document.getElementById('comments-modal');
    if (!commentsModal) {
        commentsModal = document.createElement('div');
        commentsModal.id = 'comments-modal';
        commentsModal.className = 'modal';
        commentsModal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h3>Comments</h3>
                    <button class="close-btn" id="close-comments-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="comments-container" id="comments-container">
                        <div class="loading">Loading comments...</div>
                    </div>
                    <div class="comment-form-container">
                        <form id="comment-form">
                            <div class="form-group">
                                <textarea id="comment-content" class="form-control" placeholder="Write your comment..." required rows="3"></textarea>
                            </div>
                            <div class="form-actions">
                                <button type="submit" class="btn btn-primary">Post Comment</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(commentsModal);
        
        // Add event listeners for comments modal
        document.getElementById('close-comments-modal').addEventListener('click', closeCommentsModal);
        document.getElementById('comment-form').addEventListener('submit', function(e) {
            e.preventDefault();
            handleCommentSubmit(e, commentsModal.currentPostId);
        });
        
        // Close modal when clicking outside
        commentsModal.addEventListener('click', function(e) {
            if (e.target === commentsModal) {
                closeCommentsModal();
            }
        });
    }
    
    commentsModal.currentPostId = postId;
    commentsModal.style.display = 'flex';
    loadAndDisplayComments(postId);
}

function closeCommentsModal() {
    const commentsModal = document.getElementById('comments-modal');
    if (commentsModal) {
        commentsModal.style.display = 'none';
        document.getElementById('comment-form').reset();
    }
}

async function loadAndDisplayComments(postId) {
    const commentsContainer = document.getElementById('comments-container');
    commentsContainer.innerHTML = '<div class="loading">Loading comments...</div>';
    
    try {
        const comments = await loadComments(postId);
        renderComments(comments);
    } catch (error) {
        console.error('Error loading comments:', error);
        commentsContainer.innerHTML = `<div class="error-message">Error loading comments: ${error.message}</div>`;
    }
}

function renderComments(comments) {
    const commentsContainer = document.getElementById('comments-container');
    commentsContainer.innerHTML = '';
    
    if (comments.length === 0) {
        commentsContainer.innerHTML = '<div class="no-comments">No comments yet. Be the first to comment!</div>';
        return;
    }
    
    comments.forEach(comment => {
        const commentElement = document.createElement('div');
        commentElement.className = 'comment-item';
        commentElement.innerHTML = `
            <div class="comment-header">
                <strong>${comment.author}</strong>
                <span class="comment-date">${formatDate(comment.created_at)}</span>
            </div>
            <div class="comment-content">${comment.content}</div>
        `;
        commentsContainer.appendChild(commentElement);
    });
}

async function handleCommentSubmit(e, postId) {
    e.preventDefault();
    
    const content = document.getElementById('comment-content').value.trim();
    
    if (!content) {
        showNotification('Please write a comment', 'error');
        return;
    }
    
    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    submitButton.textContent = 'Posting...';
    submitButton.disabled = true;
    
    try {
        await createComment({ 
            post_id: postId, 
            content: content 
        });
        
        document.getElementById('comment-content').value = '';
        showNotification('Comment posted successfully!', 'success');
        
        // Refresh comments and posts
        await loadAndDisplayComments(postId);
        await loadPosts(); // Refresh posts to update comment count
        
    } catch (error) {
        console.error('Comment submission error:', error);
        showNotification(error.message || 'Error posting comment. Please try again.', 'error');
    } finally {
        submitButton.textContent = originalText;
        submitButton.disabled = false;
    }
}

// Modal Functions
function openPostModal() {
    createPostModal.style.display = 'flex';
}

function closePostModalFunc() {
    createPostModal.style.display = 'none';
    postForm.reset();
}

function openEventModal() {
    createEventModal.style.display = 'flex';
}

function closeEventModalFunc() {
    createEventModal.style.display = 'none';
    eventForm.reset();
}

// Form Handlers
async function handlePostSubmit(e) {
    e.preventDefault();
    
    const title = document.getElementById('post-title').value;
    const category = document.getElementById('post-category').value;
    const content = document.getElementById('post-content').value;
    
    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    submitButton.textContent = 'Posting...';
    submitButton.disabled = true;
    
    try {
        await createPost({ title, category, content });
        closePostModalFunc();
        loadPosts();
        showNotification('Post created successfully!', 'success');
    } catch (error) {
        showNotification(error.message || 'Error creating post. Please try again.', 'error');
    } finally {
        submitButton.textContent = originalText;
        submitButton.disabled = false;
    }
}

async function handleEventSubmit(e) {
    e.preventDefault();
    
    const title = document.getElementById('event-title').value;
    const description = document.getElementById('event-description').value;
    const date = document.getElementById('event-date').value;
    const location = document.getElementById('event-location').value;
    
    const formattedDate = new Date(date).toISOString().replace('T', ' ').substring(0, 19);
    
    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    submitButton.textContent = 'Creating...';
    submitButton.disabled = true;
    
    try {
        await createEvent({ title, description, date: formattedDate, location });
        closeEventModalFunc();
        loadEvents();
        showNotification('Event created successfully!', 'success');
    } catch (error) {
        showNotification(error.message || 'Error creating event. Please try again.', 'error');
    } finally {
        submitButton.textContent = originalText;
        submitButton.disabled = false;
    }
}

// Voting
async function handleVote(postId, direction) {
    if (!currentUser) {
        showNotification('Please log in to vote', 'error');
        window.location.href = '/login';
        return;
    }
    
    try {
        const result = await votePost(postId, direction);
        // Update the vote count in the UI immediately for better UX
        const postElement = document.querySelector(`.post[data-post-id="${postId}"]`);
        if (postElement) {
            const voteCountElement = postElement.querySelector('.vote-count');
            voteCountElement.textContent = result.new_votes;
            
            // Add visual feedback
            const likeBtn = postElement.querySelector('.like-btn');
            const dislikeBtn = postElement.querySelector('.dislike-btn');
            
            if (direction === 1) {
                likeBtn.classList.add('voted');
                dislikeBtn.classList.remove('voted');
            } else {
                dislikeBtn.classList.add('voted');
                likeBtn.classList.remove('voted');
            }
        }
        showNotification('Vote recorded!', 'success');
    } catch (error) {
        showNotification(error.message || 'Error voting. Please try again.', 'error');
    }
}

// Filtering
function filterPosts() {
    const category = categoryFilter.value;
    if (category === 'all') {
        renderPosts(currentPosts);
    } else {
        const filteredPosts = currentPosts.filter(post => post.category === category);
        renderPosts(filteredPosts);
    }
}

// Stats
function updateStats() {
    const totalPosts = document.getElementById('total-posts');
    const upcomingEventsCount = document.getElementById('upcoming-events-count');
    
    if (totalPosts) {
        totalPosts.textContent = currentPosts.length;
    }
    
    if (upcomingEventsCount) {
        upcomingEventsCount.textContent = currentEvents.length;
    }
}

// Utility Functions
function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
        return 'Today';
    } else if (diffDays === 1) {
        return 'Yesterday';
    } else if (diffDays < 7) {
        return `${diffDays} days ago`;
    } else {
        return date.toLocaleDateString();
    }
}

function showNotification(message, type) {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

// Close modals when clicking outside
window.addEventListener('click', function(e) {
    if (e.target === createPostModal) {
        closePostModalFunc();
    }
    if (e.target === createEventModal) {
        closeEventModalFunc();
    }
});