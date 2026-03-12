from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from datetime import datetime
import hashlib
import os

app = Flask(__name__)
CORS(app)
app.secret_key = 'campus_connect_secret_key_2023'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///campus_connect.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Initialize SQLAlchemy without binding to app immediately
db = SQLAlchemy()

# Database Models
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(20), nullable=False, default='student')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Post(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    content = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(50), nullable=False)
    author_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    votes = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    author = db.relationship('User', backref=db.backref('posts', lazy=True))

class Event(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    date = db.Column(db.DateTime, nullable=False)
    location = db.Column(db.String(200), nullable=False)
    organizer_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    organizer = db.relationship('User', backref=db.backref('events', lazy=True))

class Comment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    content = db.Column(db.Text, nullable=False)
    post_id = db.Column(db.Integer, db.ForeignKey('post.id'), nullable=False)
    author_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    author = db.relationship('User', backref=db.backref('comments', lazy=True))
    post = db.relationship('Post', backref=db.backref('comments', lazy=True))

# Utility functions
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def check_password(password, password_hash):
    return hash_password(password) == password_hash

# Initialize database
def init_db():
    try:
        print("Creating database tables...")
        db.create_all()
        
        # Check if we already have users
        if not User.query.first():
            print("Adding sample data...")
            
            # Create sample users
            users = [
                User(username='john_doe', email='john@campus.edu', password_hash=hash_password('password123'), role='student'),
                User(username='prof_smith', email='smith@campus.edu', password_hash=hash_password('password123'), role='faculty'),
                User(username='cs_club', email='csclub@campus.edu', password_hash=hash_password('password123'), role='club_rep'),
            ]
            
            for user in users:
                db.session.add(user)
            db.session.commit()
            
            # Create sample posts
            posts = [
                Post(
                    title='Need help with Calculus assignment', 
                    content='I\'m having trouble understanding the concepts in Chapter 3. Can anyone explain the fundamental theorem of calculus?', 
                    category='academic', 
                    author_id=1, 
                    votes=12
                ),
                Post(
                    title='Computer Science Club Meeting This Friday', 
                    content='We\'ll be discussing upcoming hackathon preparations and new project ideas. Pizza will be provided!', 
                    category='clubs', 
                    author_id=3, 
                    votes=24
                ),
                Post(
                    title='Important: Change in Exam Schedule', 
                    content='Please note that the midterm exams for Engineering students have been rescheduled to next week. Check the updated timetable on the portal.', 
                    category='faculty', 
                    author_id=2, 
                    votes=42
                ),
            ]
            
            for post in posts:
                db.session.add(post)
            db.session.commit()
            
            # Create sample events
            from datetime import datetime, timedelta
            events = [
                Event(
                    title='Tech Symposium 2023', 
                    description='Annual technology conference featuring guest speakers and workshops', 
                    date=datetime.utcnow() + timedelta(days=7), 
                    location='Main Auditorium', 
                    organizer_id=3
                ),
                Event(
                    title='Cultural Fest Auditions', 
                    description='Tryouts for the annual cultural festival performances', 
                    date=datetime.utcnow() + timedelta(days=3), 
                    location='Student Center', 
                    organizer_id=1
                ),
            ]
            
            for event in events:
                db.session.add(event)
            db.session.commit()
            
            print("✅ Sample data added successfully!")
        else:
            print("✅ Database already contains data, skipping sample data creation.")
            
    except Exception as e:
        print(f"❌ Error initializing database: {e}")
        db.session.rollback()
        raise e

# Routes
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login')
def login_page():
    if 'user_id' in session:
        return redirect('/')
    return render_template('login.html')

@app.route('/signup')
def signup_page():
    if 'user_id' in session:
        return redirect('/')
    return render_template('signup.html')

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(email=data.get('email')).first()
    
    if user and check_password(data.get('password'), user.password_hash):
        session['user_id'] = user.id
        session['username'] = user.username
        session['role'] = user.role
        return jsonify({
            'message': 'Login successful',
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'role': user.role
            }
        })
    return jsonify({'message': 'Invalid email or password'}), 401

@app.route('/api/signup', methods=['POST'])
def signup():
    data = request.get_json()
    
    if User.query.filter_by(email=data.get('email')).first():
        return jsonify({'message': 'Email already registered'}), 400
    
    if User.query.filter_by(username=data.get('username')).first():
        return jsonify({'message': 'Username already taken'}), 400
    
    new_user = User(
        username=data.get('username'),
        email=data.get('email'),
        password_hash=hash_password(data.get('password')),
        role=data.get('role', 'student')
    )
    
    db.session.add(new_user)
    db.session.commit()
    
    session['user_id'] = new_user.id
    session['username'] = new_user.username
    session['role'] = new_user.role
    
    return jsonify({
        'message': 'Account created successfully',
        'user': {
            'id': new_user.id,
            'username': new_user.username,
            'email': new_user.email,
            'role': new_user.role
        }
    })

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'message': 'Logged out successfully'})

@app.route('/api/check_auth')
def check_auth():
    if 'user_id' in session:
        user = User.query.get(session['user_id'])
        return jsonify({
            'authenticated': True,
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'role': user.role
            }
        })
    return jsonify({'authenticated': False})

# API Routes for Posts
@app.route('/api/posts', methods=['GET'])
def get_posts():
    posts = Post.query.order_by(Post.created_at.desc()).all()
    posts_data = []
    for post in posts:
        posts_data.append({
            'id': post.id,
            'title': post.title,
            'content': post.content,
            'category': post.category,
            'author': post.author.username,
            'votes': post.votes,
            'comments_count': len(post.comments),
            'created_at': post.created_at.strftime('%Y-%m-%d %H:%M:%S')
        })
    return jsonify(posts_data)

@app.route('/api/posts', methods=['POST'])
def create_post():
    if 'user_id' not in session:
        return jsonify({'message': 'Please log in to create posts'}), 401
    
    data = request.get_json()
    author = User.query.get(session['user_id'])
    
    new_post = Post(
        title=data['title'],
        content=data['content'],
        category=data['category'],
        author=author
    )
    db.session.add(new_post)
    db.session.commit()
    
    return jsonify({'message': 'Post created successfully', 'id': new_post.id})

@app.route('/api/posts/<int:post_id>/vote', methods=['POST'])
def vote_post(post_id):
    post = Post.query.get_or_404(post_id)
    data = request.get_json()
    post.votes += data.get('direction', 1)
    db.session.commit()
    return jsonify({'message': 'Vote recorded', 'new_votes': post.votes})

# API Routes for Events
@app.route('/api/events', methods=['GET'])
def get_events():
    events = Event.query.order_by(Event.date.asc()).all()
    events_data = []
    for event in events:
        events_data.append({
            'id': event.id,
            'title': event.title,
            'description': event.description,
            'date': event.date.strftime('%Y-%m-%d %H:%M:%S'),
            'location': event.location,
            'organizer': event.organizer.username
        })
    return jsonify(events_data)

@app.route('/api/events', methods=['POST'])
def create_event():
    if 'user_id' not in session:
        return jsonify({'message': 'Please log in to create events'}), 401
    
    data = request.get_json()
    organizer = User.query.get(session['user_id'])
    
    new_event = Event(
        title=data['title'],
        description=data['description'],
        date=datetime.strptime(data['date'], '%Y-%m-%d %H:%M:%S'),
        location=data['location'],
        organizer=organizer
    )
    db.session.add(new_event)
    db.session.commit()
    
    return jsonify({'message': 'Event created successfully', 'id': new_event.id})

# COMMENT ROUTES - THESE WERE MISSING!
@app.route('/api/comments', methods=['POST'])
def create_comment():
    try:
        if 'user_id' not in session:
            return jsonify({'message': 'Please log in to comment'}), 401
        
        data = request.get_json()
        if not data:
            return jsonify({'message': 'No JSON data received'}), 400
            
        content = data.get('content')
        post_id = data.get('post_id')
        
        if not content or not post_id:
            return jsonify({'message': 'Missing required fields: content and post_id'}), 400
        
        # Check if post exists
        post = Post.query.get(post_id)
        if not post:
            return jsonify({'message': 'Post not found'}), 404
        
        author = User.query.get(session['user_id'])
        if not author:
            return jsonify({'message': 'User not found'}), 404
        
        new_comment = Comment(
            content=content,
            post_id=post_id,
            author=author
        )
        
        db.session.add(new_comment)
        db.session.commit()
        
        return jsonify({
            'message': 'Comment added successfully', 
            'comment': {
                'id': new_comment.id,
                'content': new_comment.content,
                'author': new_comment.author.username,
                'created_at': new_comment.created_at.strftime('%Y-%m-%d %H:%M:%S')
            }
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"Error creating comment: {str(e)}")
        return jsonify({'message': f'Server error: {str(e)}'}), 500

@app.route('/api/posts/<int:post_id>/comments', methods=['GET'])
def get_post_comments(post_id):
    try:
        comments = Comment.query.filter_by(post_id=post_id).order_by(Comment.created_at.asc()).all()
        comments_data = []
        for comment in comments:
            comments_data.append({
                'id': comment.id,
                'content': comment.content,
                'author': comment.author.username,
                'created_at': comment.created_at.strftime('%Y-%m-%d %H:%M:%S')
            })
        return jsonify(comments_data)
    except Exception as e:
        print(f"Error getting comments: {str(e)}")
        return jsonify({'message': 'Error loading comments'}), 500

if __name__ == '__main__':
    # Initialize the app with database
    db.init_app(app)
    
    with app.app_context():
        try:
            init_db()
        except Exception as e:
            print(f"Warning: Could not initialize database: {e}")
            print("The app might still work if the database already exists.")
    
    print(" Starting Campus Connect server...")
    print(" Server will be available at: http://localhost:5000")
    print(" Demo accounts:")
    print("   Student: john@campus.edu / password123")
    print("   Faculty: smith@campus.edu / password123") 
    print("   Club Rep: csclub@campus.edu / password123")
    print("\nPress Ctrl+C to stop the server")
    
    # Disable reloader to avoid file lock issues
    app.run(debug=True, use_reloader=False, host='127.0.0.1', port=5000)