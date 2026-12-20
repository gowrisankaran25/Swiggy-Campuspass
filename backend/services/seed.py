"""Rich, realistic sample data for the CampusPass demonstration.

Running `python app.py` on an empty database (or POST /api/admin/demo/reset)
seeds everything below. All people, orders and payments are fictional and all
payments are sandbox simulations.
"""
from datetime import timedelta
import json
import random

from extensions import db
from models import (
    Challenge,
    ChallengeClaim,
    Deal,
    GroupItem,
    GroupMember,
    GroupOrder,
    MenuItem,
    Notification,
    Order,
    Referral,
    Restaurant,
    RewardRedemption,
    RewardTransaction,
    StudentSubscription,
    SubscriptionPlan,
    User,
    utcnow,
)
from services.auth import hash_password
from services.order_service import create_order_from_quote, finalize_group
from services.pricing import PricingError, calculate_quote, load_cart_items
from services.rewards import REWARD_CATALOG, award_points, compute_progress

DEMO_PASSWORD = "demo1234"
DEFAULT_AVATAR = "#FC8019"


def _user(name, email, role="student", color=DEFAULT_AVATAR, **kwargs):
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(DEMO_PASSWORD),
        role=role,
        avatar_color=color,
        is_active=True,
        **kwargs,
    )
    db.session.add(user)
    return user


def _item(name, desc, price, mrp, image, category, is_veg, calories, protein, rating,
          bestseller, tags, meals, vegan=False, spice=1):
    return {
        "name": name, "description": desc, "price": price, "mrp": mrp, "image": image,
        "category": category, "is_veg": is_veg, "calories": calories, "protein": protein,
        "rating": rating, "is_bestseller": bestseller, "tags": tags, "meal_types": meals,
        "is_vegan": vegan, "spice_level": spice,
    }


def _seed_users():
    admin = _user("Riya Malhotra", "admin@campuspass.in", role="admin", color="#231F20",
                  phone="9000000001", is_verified=True, city="Chennai")
    admin.referral_code = "ADMIN001"

    # One partner login per restaurant. partner@campuspass.in manages Madras Tiffin House.
    partners = [
        ("Rajesh Iyer", "partner@campuspass.in", "#B45309"),
        ("Neha Kapoor", "neha@burgerbarn.in", "#DC2626"),
        ("Marco Rossi", "marco@napoli.in", "#16A34A"),
        ("Ananya Rao", "ananya@bowlandbloom.in", "#0D9488"),
        ("Imran Qureshi", "imran@spiceroute.in", "#9333EA"),
        ("Wendy Chen", "wendy@wokthisway.in", "#EA580C"),
        ("Karthik Raman", "karthik@chennairoplco.in", "#2563EB"),
        ("Meher D'Souza", "meher@mochamuse.in", "#7C3AED"),
    ]
    partner_users = []
    for idx, (name, email, color) in enumerate(partners):
        p = _user(name, email, role="partner", color=color, phone=f"90000001{idx:02d}",
                  is_verified=True, city="Chennai")
        p.referral_code = f"PARTNER{idx + 1:02d}"
        partner_users.append(p)

    students_spec = [
        # name, email, color, college, campus, city, student_id, diet, fav, budget, points, lifetime, referral
        ("Aarav Sharma", "aarav@campuspass.in", "#FC8019", "Anna University", "Guindy Campus, Chennai", "Chennai",
         "AU2023CS1042", "any", "South Indian,North Indian,Chinese", 6000, 0, 0, "AARAV100"),
        ("Diya Patel", "diya@campuspass.in", "#7C3AED", "Anna University", "Guindy Campus, Chennai", "Chennai",
         "AU2022EC2087", "veg", "South Indian,Healthy,Cafe", 5000, 520, 1310, "DIYA200"),
        ("Rohan Kumar", "rohan@campuspass.in", "#0E9F6E", "Anna University", "Guindy Campus, Chennai", "Chennai",
         "AU2024ME1130", "non_veg", "Burgers,North Indian,Rolls", 6500, 700, 1680, "ROHAN300"),
        ("Kabir Singh", "kabir@campuspass.in", "#2563EB", "SRM Institute of Science & Technology", "Kattankulathur Campus", "Chennai",
         "SRM2023IT4412", "non_veg", "North Indian,Burgers,Chinese", 5500, 430, 960, "KABIR400"),
        ("Ananya Iyer", "ananya@campuspass.in", "#DB2777", "VIT", "Vellore Campus", "Vellore",
         "VIT22BCE7781", "veg", "Healthy,South Indian,Cafe", 4500, 1250, 2480, "ANANYA500"),
        ("Meera Nair", "meera@campuspass.in", "#0891B2", "Christ University", "Central Campus, Bengaluru", "Bengaluru",
         "CH22BBA0912", "non_veg", "Cafe,Italian,Healthy", 7000, 410, 1090, "MEERA600"),
        ("Vikram Desai", "vikram@campuspass.in", "#9333EA", "IIT Madras", "IIT Campus, Chennai", "Chennai",
         "IITM23EE3054", "veg", "South Indian,Chinese,Healthy", 4000, 300, 720, "VIKRAM700"),
        ("Sneha Reddy", "sneha@campuspass.in", "#D97706", "BITS Pilani", "Hyderabad Campus", "Hyderabad",
         "BITS22CS5540", "non_veg", "Biryani,Chinese,Cafe", 6000, 260, 640, "SNEHA800"),
        ("Arjun Menon", "arjun@campuspass.in", "#4B5563", "NIT Tiruchirappalli", "Main Campus", "Tiruchirappalli",
         "NITT24CE2109", "non_veg", "South Indian,Rolls,Burgers", 5000, 180, 430, "ARJUN900"),
        ("Ishita Bose", "ishita@campuspass.in", "#BE123C", "Delhi University", "North Campus", "New Delhi",
         "DU23ECO1188", "any", "Cafe,Chinese,South Indian", 5500, 120, 260, "ISHITA110"),
    ]
    students = []
    for (name, email, color, college, campus, city, sid, diet, fav, budget, pts, life, ref) in students_spec:
        s = _user(
            name, email, role="student", color=color, phone="98" + str(76543210 + len(students) * 1371)[:8],
            college=college, campus=campus, city=city, student_id=sid, is_verified=True,
            verification_method="college_email", verified_at=utcnow() - timedelta(days=60),
            monthly_budget=budget, diet_preference=diet, favorite_cuisines=fav,
            address=f"Hostel Block {'ABC'[len(students) % 3]}, Room {101 + len(students) * 17}, {college}, {city}",
            referral_code=ref, reward_points=pts, lifetime_points=life,
            created_at=utcnow() - timedelta(days=90 - len(students) * 3),
        )
        students.append(s)
    primary = students[0]
    primary.phone = "9876543210"
    primary.address = "Hostel Block C, Room 214, Anna University, Guindy, Chennai 600025"
    primary.created_at = utcnow() - timedelta(days=86)

    db.session.flush()
    return admin, partner_users, students, primary


def _seed_restaurants(partner_users):
    restaurants_data = [
        {
            "owner": partner_users[0], "name": "Madras Tiffin House", "slug": "madras-tiffin-house",
            "cuisine": "South Indian, Breakfast, Tiffin",
            "description": "Three generations of Chennai tiffin wisdom. Ghee-podi dosas, pillow-soft idlis and filter coffee that tastes like a morning at Marina Beach — packed for hostel rooms.",
            "image": "/images/dosa.jpg", "cover_image": "/images/rest-1.jpg", "rating": 4.6, "rating_count": 2140,
            "delivery_time": 22, "distance": 1.2, "price_for_two": 200, "area": "Guindy",
            "is_veg": True, "is_promo": True, "student_discount_percent": 15, "delivery_fee": 29,
            "tags": "Student favourite,Breakfast,Filter coffee", "discount_text": "15% student discount",
            "opens_at": "07:00", "closes_at": "22:30",
            "menu": [
                _item("Ghee Podi Masala Dosa", "Crisp dosa layered with ghee-podi, spiced potato masala, coconut chutney & sambar.", 99, 130, "/images/dosa.jpg", "Recommended", True, 420, 11, 4.7, True, "bestseller,comfort,south-indian,budget", "breakfast,lunch,dinner"),
                _item("Idli Vada Combo", "Two steamed idlis, one medu vada, sambar and two chutneys.", 79, 100, "/images/idli.jpg", "Breakfast", True, 360, 12, 4.5, True, "budget,light,south-indian,breakfast", "breakfast,snacks"),
                _item("Mini Podi Idli", "Button idlis tossed in gunpowder ghee — the perfect chai-time companion.", 69, 85, "/images/idli.jpg", "Breakfast", True, 280, 8, 4.4, False, "budget,light,healthy,south-indian", "breakfast,snacks"),
                _item("Ven Pongal Bowl", "Ghee-roasted rice & moong dal with pepper, cashew and coconut chutney.", 89, 110, "/images/idli.jpg", "Breakfast", True, 410, 12, 4.5, False, "comfort,breakfast,desi", "breakfast,lunch"),
                _item("South Indian Full Meals", "Rice, sambar, rasam, poriyal, kootu, appalam, curd and payasam — a full banana-leaf style meal in a box.", 149, 190, "/images/thali.jpg", "Meals", True, 720, 22, 4.6, True, "comfort,full-meal,desi,south-indian,high-protein", "lunch,dinner"),
                _item("Onion Uttapam", "Thick rice pancake topped with onions, green chilli and coriander. Served with chutneys.", 95, 120, "/images/dosa.jpg", "Recommended", True, 390, 10, 4.4, False, "south-indian,comfort", "breakfast,dinner"),
                _item("Filter Coffee (Large)", "Strong degree coffee, frothed the traditional dabara way.", 39, 50, "/images/coffee.jpg", "Beverages", True, 110, 3, 4.8, True, "budget,caffeine,classic,breakfast", "breakfast,snacks"),
            ],
        },
        {
            "owner": partner_users[1], "name": "Burger Barn", "slug": "burger-barn",
            "cuisine": "Burgers, American, Fast Food",
            "description": "Big, messy, unapologetically crispy burgers built for late-night submissions and weekend cravings. Every burger is smashed to order.",
            "image": "/images/burger.jpg", "cover_image": "/images/rest-2.jpg", "rating": 4.4, "rating_count": 1680,
            "delivery_time": 28, "distance": 1.8, "price_for_two": 300, "area": "Velachery",
            "is_veg": False, "is_promo": True, "student_discount_percent": 10, "delivery_fee": 35,
            "tags": "Late night,Student combo,Burgers", "discount_text": "Flat 10% student discount",
            "opens_at": "11:00", "closes_at": "23:59",
            "menu": [
                _item("Campus Classic Veg Burger", "Crunchy aloo tikki, cheddar, lettuce and smoky house sauce in a toasted bun.", 119, 149, "/images/burger.jpg", "Recommended", True, 480, 13, 4.5, True, "budget,comfort,cheesy,veg", "lunch,snacks,dinner"),
                _item("Peri Peri Paneer Burger", "Grilled paneer slab, peri-peri mayo, onions and jalapeños.", 159, 189, "/images/burger.jpg", "Recommended", True, 520, 21, 4.5, False, "high-protein,spicy,cheesy", "lunch,dinner"),
                _item("Double Crunch Chicken Burger", "Two crispy chicken patties, cheese slice, lettuce and chipotle aioli.", 199, 239, "/images/burger.jpg", "Recommended", False, 690, 34, 4.7, True, "bestseller,high-protein,comfort", "lunch,dinner"),
                _item("Loaded Peri Peri Fries", "Crispy fries tossed in peri-peri, topped with cheese sauce. Built for sharing.", 109, 129, "/images/burger.jpg", "Sides", True, 380, 6, 4.3, False, "comfort,shareable,spicy", "snacks"),
                _item("Egg Bhurji Burger", "Masala egg bhurji, onions and mint mayo in a soft toasted bun.", 139, 169, "/images/burger.jpg", "Recommended", False, 450, 20, 4.4, False, "egg,high-protein,budget,breakfast", "breakfast,lunch,dinner"),
                _item("Choco Lava Brownie", "Warm fudgy brownie with a molten chocolate centre.", 89, 110, "/images/brownie.jpg", "Desserts", True, 360, 5, 4.6, False, "dessert,comfort,sweet,budget", "snacks"),
                _item("Cold Coffee Shake", "Thick cold coffee blended with vanilla ice cream.", 119, 139, "/images/coffee.jpg", "Beverages", True, 290, 8, 4.4, False, "caffeine,sweet,comfort", "snacks"),
            ],
        },
        {
            "owner": partner_users[2], "name": "Napoli Pizzeria", "slug": "napoli-pizzeria",
            "cuisine": "Pizza, Italian, Pasta",
            "description": "Hand-stretched dough, slow-cooked San Marzano sauce and a blazing oven. Napoli keeps it simple, fresh and perfect for sharing.",
            "image": "/images/pizza.jpg", "cover_image": "/images/rest-3.jpg", "rating": 4.5, "rating_count": 1920,
            "delivery_time": 32, "distance": 2.4, "price_for_two": 450, "area": "Adyar",
            "is_veg": False, "is_promo": True, "student_discount_percent": 12, "delivery_fee": 39,
            "tags": "Wood-fired,Shareable,Date night", "discount_text": "12% student discount",
            "opens_at": "11:30", "closes_at": "23:00",
            "menu": [
                _item("Margherita Magic (7\")", "San Marzano tomato sauce, mozzarella and fresh basil on a hand-stretched base.", 149, 199, "/images/pizza.jpg", "Recommended", True, 560, 20, 4.6, True, "budget,cheesy,classic,comfort", "lunch,dinner,snacks"),
                _item("Farmhouse Veggie Pizza (7\")", "Capsicum, onion, sweet corn, olives and a generous layer of mozzarella.", 199, 249, "/images/pizza2.jpg", "Recommended", True, 640, 24, 4.5, False, "cheesy,shareable,comfort", "lunch,dinner"),
                _item("Peri Peri Chicken Pizza (7\")", "Spicy chicken chunks, red onion, jalapeño and mozzarella.", 249, 299, "/images/pizza2.jpg", "Recommended", False, 720, 36, 4.7, True, "bestseller,high-protein,spicy", "lunch,dinner"),
                _item("Creamy Alfredo Pasta", "Penne tossed in parmesan cream sauce with herbs and garlic bread.", 189, 229, "/images/pasta.jpg", "Pasta", True, 610, 18, 4.4, False, "cheesy,comfort,italian", "lunch,dinner"),
                _item("Arrabbiata Penne", "Penne in spicy tomato-basil sauce, finished with olives and chilli flakes.", 169, 199, "/images/pasta.jpg", "Pasta", True, 430, 13, 4.4, False, "healthy,spicy,italian,vegan", "lunch,dinner", vegan=True),
                _item("Cheesy Garlic Bread", "Four buttery garlic breadsticks loaded with mozzarella and herbs.", 109, 139, "/images/pizza2.jpg", "Sides", True, 390, 12, 4.5, False, "cheesy,shareable,comfort", "snacks"),
                _item("Choco Lava Brownie", "Fudgy brownie with molten chocolate centre.", 99, 120, "/images/brownie.jpg", "Desserts", True, 380, 6, 4.5, False, "dessert,comfort,sweet", "snacks"),
            ],
        },
        {
            "owner": partner_users[3], "name": "Bowl & Bloom", "slug": "bowl-and-bloom",
            "cuisine": "Healthy, Salads, Protein Bowls",
            "description": "Fresh, calorie-counted bowls with bold flavour. Macros printed on every box, because abs are built in the kitchen (and the gym).",
            "image": "/images/healthybowl.jpg", "cover_image": "/images/rest-4.jpg", "rating": 4.7, "rating_count": 1210,
            "delivery_time": 25, "distance": 2.1, "price_for_two": 320, "area": "Saidapet",
            "is_veg": True, "is_promo": True, "student_discount_percent": 10, "delivery_fee": 29,
            "tags": "High protein,Fresh daily,Calorie counted", "discount_text": "10% student discount",
            "opens_at": "08:00", "closes_at": "22:00",
            "menu": [
                _item("Paneer Tikka Power Bowl", "Charred paneer tikka, brown rice, rajma, mint slaw and hung-curd dressing.", 179, 219, "/images/healthybowl.jpg", "Recommended", True, 480, 32, 4.8, True, "high-protein,healthy,bestseller,protein-bowl", "lunch,dinner"),
                _item("Sprout & Quinoa Salad", "Moong sprouts, quinoa, cucumber, cherry tomato, pomegranate and lemon-herb dressing.", 149, 179, "/images/salad.jpg", "Recommended", True, 310, 17, 4.6, True, "healthy,light,vegan,high-fiber,salad", "lunch,dinner,snacks", vegan=True),
                _item("Grilled Chicken Grain Bowl", "Herb-grilled chicken, millets, roasted veggies, hummus and greens.", 219, 259, "/images/healthybowl.jpg", "Recommended", False, 520, 42, 4.7, True, "high-protein,healthy,grilled,bestseller", "lunch,dinner"),
                _item("Overnight Oats & Fruit Cup", "Rolled oats, Greek yogurt, banana, berries, chia and honey.", 109, 129, "/images/healthybowl.jpg", "Breakfast", True, 290, 14, 4.5, False, "healthy,breakfast,light,sweet", "breakfast,snacks"),
                _item("Grilled Veg Club Sandwich", "Multigrain sandwich with grilled vegetables, pesto and cottage cheese.", 139, 169, "/images/sandwich.jpg", "Snacks", True, 380, 19, 4.4, False, "healthy,high-protein,budget", "breakfast,snacks,dinner"),
                _item("Mango Lassi", "Thick, chilled lassi with Alphonso mango pulp and roasted pistachio.", 89, 109, "/images/juice.jpg", "Beverages", True, 180, 6, 4.5, False, "light,sweet,refreshing", "breakfast,snacks"),
            ],
        },
        {
            "owner": partner_users[4], "name": "Spice Route", "slug": "spice-route",
            "cuisine": "North Indian, Biryani, Mughlai",
            "description": "Dum-cooked biryanis, silky curries and buttery rotis from across North India. Slow-cooked in small batches, every single day.",
            "image": "/images/biryani.jpg", "cover_image": "/images/rest-5.jpg", "rating": 4.5, "rating_count": 2430,
            "delivery_time": 35, "distance": 2.8, "price_for_two": 400, "area": "Nungambakkam",
            "is_veg": False, "is_promo": True, "student_discount_percent": 12, "delivery_fee": 39,
            "tags": "Dum biryani,Late night,Family packs", "discount_text": "12% student discount",
            "opens_at": "11:00", "closes_at": "23:30",
            "menu": [
                _item("Hyderabadi Chicken Dum Biryani", "Long-grain basmati layered with marinated chicken, saffron and fried onions. Served with raita & salan.", 219, 269, "/images/biryani.jpg", "Recommended", False, 720, 38, 4.7, True, "bestseller,high-protein,comfort,desi,spicy", "lunch,dinner", spice=2),
                _item("Paneer Butter Masala + 2 Butter Roti", "Creamy tomato-cashew paneer curry with two soft butter rotis.", 189, 229, "/images/paneer.jpg", "Recommended", True, 640, 24, 4.5, True, "comfort,cheesy,desi", "lunch,dinner"),
                _item("Veg Dum Biryani", "Basmati rice dum-cooked with seasonal veggies, mint and whole spices. With raita.", 169, 199, "/images/biryani.jpg", "Biryani", True, 620, 15, 4.4, False, "comfort,desi,spicy", "lunch,dinner", spice=2),
                _item("Chole Bhature", "Two fluffy bhature with slow-cooked Punjabi chole, onion and pickle.", 129, 159, "/images/curry.jpg", "Recommended", True, 650, 18, 4.5, True, "comfort,desi,budget,student-favourite", "lunch,breakfast", spice=2),
                _item("Butter Chicken Rice Bowl", "Tandoori chicken in silky makhani gravy over jeera rice.", 229, 269, "/images/chickencurry.jpg", "Curries", False, 690, 36, 4.6, False, "high-protein,comfort,cheesy,desi", "lunch,dinner"),
                _item("Dal Makhani & Jeera Rice", "Slow-simmered black dal with jeera rice and pickle.", 149, 179, "/images/curry.jpg", "Curries", True, 540, 17, 4.4, False, "comfort,desi,budget", "lunch,dinner"),
                _item("Gulab Jamun (2 pc)", "Warm khoya dumplings soaked in cardamom sugar syrup.", 69, 79, "/images/dessert.jpg", "Desserts", True, 320, 4, 4.5, False, "dessert,sweet,budget", "snacks"),
            ],
        },
        {
            "owner": partner_users[5], "name": "Wok This Way", "slug": "wok-this-way",
            "cuisine": "Chinese, Asian, Noodles, Momos",
            "description": "High-flame woks, house-made chilli oils and momos steamed to order. Indo-Chinese classics with a street-food soul.",
            "image": "/images/noodles.jpg", "cover_image": "/images/rest-6.jpg", "rating": 4.3, "rating_count": 1440,
            "delivery_time": 30, "distance": 2.6, "price_for_two": 280, "area": "T. Nagar",
            "is_veg": False, "is_promo": False, "student_discount_percent": 10, "delivery_fee": 35,
            "tags": "Wok tossed,Late night,Spicy", "discount_text": "10% student discount",
            "opens_at": "12:00", "closes_at": "23:30",
            "menu": [
                _item("Veg Hakka Noodles", "Wok-tossed noodles with crunchy vegetables and house soy-chilli sauce.", 129, 159, "/images/mealprep.jpg", "Recommended", True, 480, 12, 4.4, True, "budget,comfort,vegan,desi-chinese", "lunch,dinner,snacks", vegan=True),
                _item("Chicken Schezwan Fried Rice", "Spicy schezwan fried rice with shredded chicken and spring onion.", 169, 199, "/images/friedrice.jpg", "Recommended", False, 610, 28, 4.5, True, "spicy,high-protein,comfort", "lunch,dinner", spice=3),
                _item("Steamed Veg Momos (6 pc)", "Soft steamed momos with spicy red chutney.", 99, 119, "/images/momos.jpg", "Starters", True, 320, 10, 4.5, True, "budget,comfort,vegan,light,shareable", "snacks", vegan=True),
                _item("Chilli Paneer Dry", "Crispy paneer tossed with peppers, onion and spicy chilli sauce.", 179, 209, "/images/paneer.jpg", "Starters", True, 460, 22, 4.4, False, "high-protein,spicy,shareable", "snacks,dinner", spice=2),
                _item("Chicken Momos (6 pc)", "Juicy chicken momos with fiery chutney.", 129, 149, "/images/momos.jpg", "Starters", False, 370, 22, 4.4, False, "high-protein,comfort,spicy", "snacks,dinner"),
                _item("Triple Schezwan Rice", "Fried rice, noodles, gravy and crispy veggies in one loaded bowl.", 199, 239, "/images/friedrice.jpg", "Bowls", True, 760, 18, 4.3, False, "comfort,spicy,shareable", "lunch,dinner", spice=2),
                _item("Chilli Chicken Gravy", "Indo-Chinese chilli chicken with bell peppers and spring onion.", 199, 229, "/images/chickencurry.jpg", "Starters", False, 520, 30, 4.4, False, "high-protein,spicy", "dinner", spice=3),
            ],
        },
        {
            "owner": partner_users[6], "name": "Chennai Roll Co.", "slug": "chennai-roll-co",
            "cuisine": "Rolls, Shawarma, Street Food",
            "description": "Flaky parathas, charcoal-grilled shawarma and chutneys ground fresh every morning. Rolled tight, packed hot, eaten on the go.",
            "image": "/images/roll.jpg", "cover_image": "/images/rest-7.jpg", "rating": 4.4, "rating_count": 1320,
            "delivery_time": 24, "distance": 1.5, "price_for_two": 220, "area": "Guindy",
            "is_veg": False, "is_promo": True, "student_discount_percent": 10, "delivery_fee": 25,
            "tags": "Budget bites,Grab & go,Street style", "discount_text": "10% student discount",
            "opens_at": "11:00", "closes_at": "23:30",
            "menu": [
                _item("Egg Masala Roll", "Flaky paratha wrapped around spiced egg bhurji, onions and mint chutney.", 89, 109, "/images/roll.jpg", "Recommended", False, 420, 17, 4.5, True, "egg,budget,street-food,student-favourite,breakfast", "breakfast,lunch,snacks,dinner"),
                _item("Paneer Tikka Roll", "Char-grilled paneer tikka, mint mayo and crunchy onions in a warm paratha.", 129, 149, "/images/roll.jpg", "Recommended", True, 480, 21, 4.6, True, "high-protein,bestseller,street-food,comfort", "lunch,snacks,dinner"),
                _item("Chicken Shawarma Roll", "Middle-Eastern spiced chicken, garlic sauce and pickled veggies in soft pita.", 149, 179, "/images/shawarma.jpg", "Recommended", False, 520, 29, 4.5, True, "high-protein,street-food,comfort", "lunch,dinner,snacks"),
                _item("Aloo Achari Roll", "Tangy achari potato, onion and mint chutney in a crisp paratha.", 69, 85, "/images/roll.jpg", "Recommended", True, 360, 8, 4.3, False, "budget,vegan,street-food,student-favourite", "snacks,lunch", vegan=True),
                _item("Double Chicken Loaded Wrap", "Loaded chicken shawarma wrap with fries and cheese.", 189, 219, "/images/shawarma.jpg", "Recommended", False, 720, 40, 4.6, False, "high-protein,comfort,cheesy", "lunch,dinner"),
                _item("Masala Lemonade", "Chilled nimbu soda with chaat masala and mint.", 49, 60, "/images/juice.jpg", "Beverages", True, 90, 1, 4.4, False, "budget,light,refreshing,vegan", "snacks,lunch", vegan=True),
                _item("Chocolate Brownie Roll", "Warm brownie wrapped in a sweet paratha with chocolate sauce.", 99, 119, "/images/brownie.jpg", "Desserts", True, 450, 7, 4.5, False, "dessert,sweet,comfort", "snacks"),
            ],
        },
        {
            "owner": partner_users[7], "name": "Mocha Muse Cafe", "slug": "mocha-muse-cafe",
            "cuisine": "Cafe, Beverages, Desserts, Continental",
            "description": "Slow music, fast Wi-Fi and all-day breakfast. The unofficial study hall of Guindy, now delivering focus fuel to your desk.",
            "image": "/images/coffee.jpg", "cover_image": "/images/rest-8.jpg", "rating": 4.6, "rating_count": 980,
            "delivery_time": 20, "distance": 1.0, "price_for_two": 250, "area": "Guindy",
            "is_veg": True, "is_promo": True, "student_discount_percent": 8, "delivery_fee": 19,
            "tags": "Study spot,Cold brew,All-day breakfast", "discount_text": "8% student discount",
            "opens_at": "08:00", "closes_at": "23:00",
            "menu": [
                _item("Cold Coffee with Ice Cream", "Thick-blended cold coffee topped with vanilla ice cream and cocoa.", 119, 139, "/images/coffee.jpg", "Recommended", True, 280, 7, 4.7, True, "caffeine,comfort,sweet,bestseller", "snacks,breakfast"),
                _item("Masala Chai & Bun Maska", "Cutting chai with fluffy butter bun maska.", 69, 85, "/images/coffee.jpg", "Recommended", True, 310, 7, 4.5, True, "budget,comfort,desi,caffeine,student-favourite", "breakfast,snacks"),
                _item("Bombay Grilled Sandwich", "Triple-layer sandwich with mint chutney, potato, cucumber and cheese.", 109, 129, "/images/sandwich.jpg", "Recommended", True, 420, 14, 4.5, True, "comfort,budget,cheesy,student-favourite", "breakfast,snacks,dinner"),
                _item("Belgian Chocolate Brownie", "Fudgy brownie with molten chocolate centre.", 99, 119, "/images/brownie.jpg", "Desserts", True, 410, 6, 4.7, True, "dessert,sweet,comfort,bestseller", "snacks"),
                _item("Banana Nutella Pancakes", "Three fluffy pancakes with banana, Nutella and toasted nuts.", 159, 189, "/images/pancake.jpg", "Desserts", True, 560, 12, 4.6, False, "sweet,comfort,breakfast", "breakfast,snacks"),
                _item("Alfredo Penne Bowl", "Creamy parmesan penne with herbs and garlic bread.", 179, 209, "/images/pasta.jpg", "Pasta", True, 590, 17, 4.4, False, "cheesy,comfort,italian", "lunch,dinner"),
                _item("Fresh Orange Cold Pressed Juice", "No sugar, no concentrate — just cold-pressed oranges.", 89, 99, "/images/juice.jpg", "Beverages", True, 110, 2, 4.5, False, "healthy,light,vegan,refreshing", "breakfast,snacks", vegan=True),
                _item("Paneer Tikka Sandwich", "Grilled sandwich with smoky paneer tikka, onions and mint mayo.", 149, 169, "/images/sandwich.jpg", "Recommended", True, 440, 24, 4.5, False, "high-protein,grilled,healthy", "breakfast,lunch,dinner"),
            ],
        },
    ]

    restaurants = []
    for data in restaurants_data:
        menu = data.pop("menu")
        owner = data.pop("owner")
        restaurant = Restaurant(owner_id=owner.id, campus="Anna University, Guindy", city="Chennai", **data)
        db.session.add(restaurant)
        db.session.flush()
        for item in menu:
            db.session.add(MenuItem(restaurant_id=restaurant.id, **item))
        restaurants.append(restaurant)
    db.session.flush()
    return restaurants


def _seed_deals(restaurants):
    now = utcnow()
    deals = [
        Deal(title="Flat ₹50 off your first feast", subtitle="On orders above ₹199 · New students",
             description="Kick off your CampusPass journey with ₹50 off any order above ₹199. Pairs perfectly with a late-night biryani.",
             code="CAMPUS50", discount_type="flat", discount_value=50, min_order=199, max_discount=50,
             campus="All campuses", image="/images/mealprep.jpg", badge="New student offer", gradient="orange",
             valid_until=now + timedelta(days=30), is_active=True),
        Deal(title="Student Tuesdays at Madras Tiffin", subtitle="20% off up to ₹60 · Min order ₹149",
             description="Every Tuesday, your favourite ghee-podi dosa and filter coffee just got student-priced.",
             code="TIFFIN20", discount_type="percent", discount_value=20, min_order=149, max_discount=60,
             restaurant_id=restaurants[0].id, campus="Anna University, Guindy", image="/images/dosa.jpg",
             badge="Student Tuesday", gradient="amber", valid_until=now + timedelta(days=45), is_active=True),
        Deal(title="Group feast? Flat ₹75 off", subtitle="On orders above ₹399 · Split with your squad",
             description="Planning a floor party? Combine with Smart Group Ordering to unlock an extra group discount and one shared delivery.",
             code="FEAST75", discount_type="flat", discount_value=75, min_order=399, max_discount=75,
             campus="All campuses", image="/images/pizza2.jpg", badge="Group saver", gradient="dark",
             valid_until=now + timedelta(days=20), is_active=True),
        Deal(title="Healthy week: 15% off at Bowl & Bloom", subtitle="Up to ₹50 off · Min order ₹129",
             description="Eat clean through submission week. Protein bowls, quinoa salads and fruit cups with a student-only 15% off.",
             code="BOWL15", discount_type="percent", discount_value=15, min_order=129, max_discount=50,
             restaurant_id=restaurants[3].id, campus="All campuses", image="/images/salad.jpg",
             badge="Sponsored", gradient="green", valid_until=now + timedelta(days=25), is_active=True,
             is_sponsored=True, sponsor_name="Bowl & Bloom"),
        Deal(title="Late-night cravings: 20% off", subtitle="Up to ₹60 off · Min order ₹249",
             description="For 11 PM submissions and 2 AM group chats. 20% off big orders when the library lights stay on.",
             code="NIGHT20", discount_type="percent", discount_value=20, min_order=249, max_discount=60,
             campus="All campuses", image="/images/burger.jpg", badge="After 8 PM", gradient="purple",
             valid_until=now + timedelta(days=15), is_active=True),
        Deal(title="Study break at Mocha Muse", subtitle="Flat ₹25 off · Min order ₹99",
             description="Cold coffee, bun maska and a corner seat with working Wi-Fi. The official fuel of your next all-nighter.",
             code="MOCHA25", discount_type="flat", discount_value=25, min_order=99, max_discount=25,
             restaurant_id=restaurants[7].id, campus="Anna University, Guindy", image="/images/coffee.jpg",
             badge="Cafe partner", gradient="cream", valid_until=now + timedelta(days=20), is_active=True),
        Deal(title="Refer 2 friends, get ₹100 off", subtitle="Flat ₹100 off · Min order ₹299",
             description="Share your referral code. When two friends verify, this feast-sized coupon lands in your rewards wallet.",
             code="CAMPUS100", discount_type="flat", discount_value=100, min_order=299, max_discount=100,
             campus="All campuses", image="/images/thali.jpg", badge="Referral reward", gradient="teal",
             valid_until=now + timedelta(days=60), is_active=True),
    ]
    for d in deals:
        db.session.add(d)
    db.session.flush()
    return deals


def _seed_plans():
    plans = [
        SubscriptionPlan(
            name="Lite", slug="lite", tagline="A week of small wins for chai-and-snacks days.",
            price=25, duration_days=7, discount_percent=5, free_delivery_min=199, reward_multiplier=1,
            features=[
                "5% extra off every student order",
                "Free delivery on orders above ₹199",
                "Weekly AI meal planner",
                "Spend insights & budget alerts",
                "Cancel anytime — no questions",
            ],
            is_popular=False, is_active=True, accent="green", sort_order=1,
        ),
        SubscriptionPlan(
            name="Plus", slug="plus", tagline="The sweet spot for hostel hunger.",
            price=99, duration_days=30, discount_percent=10, free_delivery_min=99, reward_multiplier=2,
            features=[
                "10% extra off every student order",
                "Free delivery on orders above ₹99",
                "2x reward points on every order",
                "Priority kitchens & faster slots",
                "Weekly meal planner + smart budget tracker",
                "Exclusive Plus-only campus drops",
            ],
            is_popular=True, is_active=True, accent="orange", sort_order=2,
        ),
        SubscriptionPlan(
            name="Pro", slug="pro", tagline="Serious savings for serious foodies.",
            price=179, duration_days=30, discount_percent=15, free_delivery_min=0, reward_multiplier=3,
            features=[
                "15% extra off every student order",
                "Free delivery — no minimum order",
                "3x reward points on every order",
                "Zero surge fee during exams",
                "Exclusive Pro-only campus tastings",
                "Weekly meal planner + smart budget tracker",
            ],
            is_popular=False, is_active=True, accent="dark", sort_order=3,
        ),
        SubscriptionPlan(
            name="Semester Pro", slug="semester-pro", tagline="One pass. An entire semester of savings.",
            price=449, duration_days=120, discount_percent=15, free_delivery_min=0, reward_multiplier=3,
            features=[
                "Everything in Pro for 120 days",
                "15% extra off every student order",
                "Free delivery — no minimum order",
                "3x reward points on every order",
                "Zero surge fee during exams",
                "Save 37% vs paying monthly for Pro",
            ],
            is_popular=False, is_active=True, accent="gold", sort_order=4,
        ),
    ]
    for p in plans:
        if isinstance(p.features, list):
            p.features = json.dumps(p.features)
        db.session.add(p)
    db.session.flush()
    return plans


def _seed_subscriptions(students, plans):
    now = utcnow()
    lite, plus, pro, sem_pro = plans
    specs = [
        (students[0], plus, now - timedelta(days=13), now + timedelta(days=17), "PAY-DEMO-PLUS01"),
        (students[1], plus, now - timedelta(days=8), now + timedelta(days=22), "PAY-DEMO-PLUS02"),
        (students[4], pro, now - timedelta(days=19), now + timedelta(days=11), "PAY-DEMO-PRO03"),
        (students[5], pro, now - timedelta(days=5), now + timedelta(days=25), "PAY-DEMO-PRO04"),
        (students[9], lite, now - timedelta(days=2), now + timedelta(days=5), "PAY-DEMO-LITE05"),
        # historical / expired subscriptions for admin reporting
        (students[2], lite, now - timedelta(days=40), now - timedelta(days=33), "PAY-DEMO-LITE06"),
        (students[3], plus, now - timedelta(days=45), now - timedelta(days=15), "PAY-DEMO-PLUS07"),
        (students[7], plus, now - timedelta(days=60), now - timedelta(days=30), "PAY-DEMO-PLUS08"),
        (students[8], sem_pro, now - timedelta(days=20), now + timedelta(days=100), "PAY-DEMO-SEM09"),
    ]
    subs = []
    for user, plan, start, end, ref in specs:
        sub = StudentSubscription(
            user_id=user.id, plan_id=plan.id, status="active" if end > now else "expired",
            started_at=start, expires_at=end, payment_method="UPI sandbox", payment_ref=ref,
            orders_used=0, savings_total=0,
        )
        db.session.add(sub)
        subs.append(sub)
    db.session.flush()
    return subs


def _seed_primary_and_group_orders(students, restaurants, primary):
    now = utcnow()
    rest = {r.name: r for r in restaurants}
    other = students[1:]
    sub_start = now - timedelta(days=13)
    primary_orders = []

    def submit(days=0, hours=0, minutes=0, restaurant=None, item_qty=None, status="delivered",
               coupon=None, payment="UPI sandbox", group_order_id=None):
        ts = now - timedelta(days=days, hours=hours, minutes=minutes)
        items = load_cart_items(restaurant.id, [{"menu_item_id": it.id, "qty": q} for it, q in item_qty])
        apply_pass = ts >= sub_start
        quote = calculate_quote(primary, restaurant, items, coupon_code=coupon, apply_pass=apply_pass)
        order = create_order_from_quote(
            primary, restaurant, quote, items, placed_at=ts, status=status,
            address=primary.address, campus=primary.campus, payment_method=payment,
            group_order_id=group_order_id, award=True,
        )
        primary_orders.append(order)
        return order

    def items_by_name(restaurant, pairs):
        lookup = {i.name: i for i in restaurant.menu_items}
        return [(lookup[name], qty) for name, qty in pairs]

    # ---- Earlier group order owned by Rohan (settled today, 5 hours ago) ----
    napoli = rest["Napoli Pizzeria"]
    pizza_group = GroupOrder(
        code="PIZZA6", title="Hostel Block C Pizza Night", owner_id=other[1].id, restaurant_id=napoli.id,
        campus="Guindy Campus, Chennai", max_members=5, status="open", expires_at=now + timedelta(hours=2),
        created_at=now - timedelta(hours=5, minutes=30), expire_after_minutes=60,
    )
    db.session.add(pizza_group)
    db.session.flush()
    rohan, diya = other[1], other[0]
    rohan_m = GroupMember(group_id=pizza_group.id, user_id=rohan.id, is_owner=True, avatar_color=rohan.avatar_color)
    diya_m = GroupMember(group_id=pizza_group.id, user_id=diya.id, avatar_color=diya.avatar_color)
    aarav_m = GroupMember(group_id=pizza_group.id, user_id=primary.id, avatar_color=primary.avatar_color)
    db.session.add_all([rohan_m, diya_m, aarav_m])
    db.session.flush()
    for member, pairs in [
        (rohan_m, [("Margherita Magic (7\")", 1), ("Cheesy Garlic Bread", 1)]),
        (diya_m, [("Farmhouse Veggie Pizza (7\")", 1), ("Choco Lava Brownie", 1)]),
        (aarav_m, [("Peri Peri Chicken Pizza (7\")", 1)]),
    ]:
        for name, qty in pairs:
            mi = next(i for i in napoli.menu_items if i.name == name)
            db.session.add(GroupItem(group_id=pizza_group.id, member_id=member.id, menu_item_id=mi.id,
                                     name=mi.name, price=mi.price, qty=qty, image=mi.image, is_veg=mi.is_veg))
    db.session.flush()
    _, group_orders = finalize_group(pizza_group, placed_at=now - timedelta(hours=5), award=True, commit=False)
    primary_orders.extend([o for o in group_orders if o.user_id == primary.id])
    db.session.flush()
    group_order_id = pizza_group.id

    # ---- Primary's personal order history ----
    submit(hours=3, minutes=5, restaurant=rest["Madras Tiffin House"],
           item_qty=items_by_name(rest["Madras Tiffin House"], [("Ghee Podi Masala Dosa", 1), ("Filter Coffee (Large)", 1)]),
           status="delivered", payment="UPI sandbox")
    submit(minutes=25, restaurant=rest["Spice Route"],
           item_qty=items_by_name(rest["Spice Route"], [("Hyderabadi Chicken Dum Biryani", 1), ("Gulab Jamun (2 pc)", 1)]),
           status="out_for_delivery", payment="UPI sandbox")
    submit(days=1, hours=2, restaurant=rest["Burger Barn"],
           item_qty=items_by_name(rest["Burger Barn"], [("Double Crunch Chicken Burger", 1), ("Loaded Peri Peri Fries", 1)]),
           coupon="CAMPUS50", payment="UPI sandbox")
    submit(days=2, hours=4, restaurant=rest["Mocha Muse Cafe"],
           item_qty=items_by_name(rest["Mocha Muse Cafe"], [("Cold Coffee with Ice Cream", 1), ("Bombay Grilled Sandwich", 1)]),
           coupon="MOCHA25", payment="Card sandbox")
    submit(days=3, hours=1, restaurant=rest["Bowl & Bloom"],
           item_qty=items_by_name(rest["Bowl & Bloom"], [("Paneer Tikka Power Bowl", 1), ("Sprout & Quinoa Salad", 1)]),
           coupon="BOWL15", payment="UPI sandbox")
    submit(days=4, hours=3, restaurant=rest["Wok This Way"],
           item_qty=items_by_name(rest["Wok This Way"], [("Veg Hakka Noodles", 1), ("Steamed Veg Momos (6 pc)", 1)]),
           payment="UPI sandbox")
    submit(days=9, hours=2, restaurant=rest["Madras Tiffin House"],
           item_qty=items_by_name(rest["Madras Tiffin House"], [("South Indian Full Meals", 1), ("Filter Coffee (Large)", 1)]),
           coupon="TIFFIN20", payment="UPI sandbox")
    submit(days=11, hours=5, restaurant=rest["Chennai Roll Co."],
           item_qty=items_by_name(rest["Chennai Roll Co."], [("Chicken Shawarma Roll", 1), ("Paneer Tikka Roll", 1)]),
           payment="Card sandbox")
    submit(days=16, hours=2, restaurant=rest["Burger Barn"],
           item_qty=items_by_name(rest["Burger Barn"], [("Campus Classic Veg Burger", 1), ("Choco Lava Brownie", 1)]),
           payment="Cash on delivery")
    submit(days=23, hours=4, restaurant=rest["Spice Route"],
           item_qty=items_by_name(rest["Spice Route"], [("Chole Bhature", 1), ("Gulab Jamun (2 pc)", 1)]),
           payment="UPI sandbox")
    submit(days=29, hours=1, restaurant=rest["Mocha Muse Cafe"],
           item_qty=items_by_name(rest["Mocha Muse Cafe"], [("Banana Nutella Pancakes", 1)]),
           status="cancelled", payment="UPI sandbox")
    submit(days=34, hours=3, restaurant=rest["Napoli Pizzeria"],
           item_qty=items_by_name(rest["Napoli Pizzeria"], [("Farmhouse Veggie Pizza (7\")", 1), ("Cheesy Garlic Bread", 1)]),
           payment="UPI sandbox")
    submit(days=48, hours=2, restaurant=rest["Madras Tiffin House"],
           item_qty=items_by_name(rest["Madras Tiffin House"], [("Mini Podi Idli", 1), ("Ven Pongal Bowl", 1), ("Filter Coffee (Large)", 2)]),
           coupon="CAMPUS50", payment="UPI sandbox")
    submit(days=59, hours=4, restaurant=rest["Chennai Roll Co."],
           item_qty=items_by_name(rest["Chennai Roll Co."], [("Egg Masala Roll", 2), ("Masala Lemonade", 2)]),
           payment="Cash on delivery")
    submit(days=71, hours=2, restaurant=rest["Spice Route"],
           item_qty=items_by_name(rest["Spice Route"], [("Veg Dum Biryani", 1), ("Dal Makhani & Jeera Rice", 1)]),
           payment="UPI sandbox")
    submit(days=85, hours=5, restaurant=rest["Burger Barn"],
           item_qty=items_by_name(rest["Burger Barn"], [("Peri Peri Paneer Burger", 1), ("Egg Bhurji Burger", 1), ("Cold Coffee Shake", 1)]),
           payment="Card sandbox")
    submit(days=103, hours=2, restaurant=rest["Madras Tiffin House"],
           item_qty=items_by_name(rest["Madras Tiffin House"], [("Onion Uttapam", 1), ("Idli Vada Combo", 1)]),
           payment="UPI sandbox")
    submit(days=131, hours=3, restaurant=rest["Napoli Pizzeria"],
           item_qty=items_by_name(rest["Napoli Pizzeria"], [("Margherita Magic (7\")", 1), ("Arrabbiata Penne", 1)]),
           payment="UPI sandbox")
    submit(days=153, hours=4, restaurant=rest["Wok This Way"],
           item_qty=items_by_name(rest["Wok This Way"], [("Triple Schezwan Rice", 1), ("Chilli Paneer Dry", 1)]),
           payment="UPI sandbox")
    db.session.flush()
    return primary_orders, group_order_id


def _seed_other_orders(students, restaurants, primary, group_order_id):
    rng = random.Random(20261220)
    now = utcnow()
    others = students[1:]
    weights = [6, 5, 4, 4, 6, 4, 5, 5]
    choices = rng.choices(range(len(restaurants)), weights=weights, k=48)
    coupons = ["CAMPUS50", "FEAST75", "NIGHT20"]

    for idx, r_idx in enumerate(choices):
        user = rng.choice(others)
        restaurant = restaurants[r_idx]
        menu = restaurant.menu_items
        picks = rng.sample(menu, k=min(len(menu), rng.choice([1, 2, 2, 3])))
        raw_items = [{"menu_item_id": it.id, "qty": rng.choice([1, 1, 1, 2])} for it in picks]
        try:
            items = load_cart_items(restaurant.id, raw_items)
        except PricingError:
            continue
        days_ago = rng.randint(3, 168)
        ts = now - timedelta(days=days_ago, minutes=rng.randint(10, 700))
        sub = (StudentSubscription.query.filter(StudentSubscription.user_id == user.id,
                                                StudentSubscription.started_at <= ts,
                                                StudentSubscription.expires_at >= ts).first())
        apply_pass = bool(sub and sub.plan and sub.is_valid())
        coupon = rng.choice(coupons) if rng.random() < 0.35 else None
        quote = None
        if coupon:
            try:
                quote = calculate_quote(user, restaurant, items, coupon_code=coupon, apply_pass=apply_pass)
            except PricingError:
                quote = None
        if quote is None:
            quote = calculate_quote(user, restaurant, items, apply_pass=apply_pass)
        payment = rng.choices(["UPI sandbox", "Card sandbox", "Cash on delivery"], weights=[6, 3, 1])[0]
        status = "cancelled" if idx in (17, 39) and days_ago > 10 else "delivered"
        create_order_from_quote(
            user, restaurant, quote, items, placed_at=ts, status=status, award=False,
            payment_method=payment, campus=user.campus, address=user.address,
        )

    # A few live partner orders from today so partner dashboards feel alive.
    tiffin = restaurants[0]
    burger = restaurants[1]
    lookup = {i.name: i for i in tiffin.menu_items}
    live_specs = [
        (students[7], [("South Indian Full Meals", 1), ("Filter Coffee (Large)", 2)], 9, "placed", "UPI sandbox"),
        (students[8], [("Ghee Podi Masala Dosa", 1), ("Idli Vada Combo", 1)], 21, "preparing", "Card sandbox"),
        (students[9], [("Ven Pongal Bowl", 1), ("Filter Coffee (Large)", 1)], 68, "delivered", "UPI sandbox"),
    ]
    for user, pairs, mins_ago, status, payment in live_specs:
        items = [(lookup[n], q) for n, q in pairs]
        ts = now - timedelta(minutes=mins_ago)
        apply_pass = user.id == students[9].id
        quote = calculate_quote(user, tiffin, items, apply_pass=apply_pass)
        create_order_from_quote(user, tiffin, quote, items, placed_at=ts, status=status, award=False,
                                payment_method=payment, campus=user.campus, address=user.address)

    blookup = {i.name: i for i in burger.menu_items}
    meera = students[5]
    b_items = [(blookup["Double Crunch Chicken Burger"], 1), (blookup["Choco Lava Brownie"], 1)]
    b_quote = calculate_quote(meera, burger, b_items, apply_pass=True)
    create_order_from_quote(meera, burger, b_quote, b_items, placed_at=now - timedelta(minutes=14),
                            status="preparing", award=False, payment_method="UPI sandbox",
                            campus=meera.campus, address=meera.address)
    db.session.flush()


def _seed_open_groups(students, restaurants, primary):
    now = utcnow()
    rest = {r.name: r for r in restaurants}

    def add_member(group, user, is_owner=False, color=None, is_demo=False, guest_name=None):
        m = GroupMember(group_id=group.id, user_id=user.id if user else None, guest_name=guest_name,
                        is_owner=is_owner, avatar_color=color or (user.avatar_color if user else "#FC8019"),
                        is_demo=is_demo)
        db.session.add(m)
        db.session.flush()
        return m

    def add_items(group, member, restaurant, pairs):
        lookup = {i.name: i for i in restaurant.menu_items}
        for name, qty in pairs:
            mi = lookup[name]
            db.session.add(GroupItem(group_id=group.id, member_id=member.id, menu_item_id=mi.id,
                                     name=mi.name, price=mi.price, qty=qty, image=mi.image, is_veg=mi.is_veg))
        db.session.flush()

    diya, rohan, kabir, ananya = students[1], students[2], students[3], students[4]

    # 1) Open group owned by Aarav — immediately visible in "Your groups".
    rolls = rest["Chennai Roll Co."]
    g_own = GroupOrder(code="ROLLZ5", title="Block C Dinner Squad", owner_id=primary.id, restaurant_id=rolls.id,
                       campus="Guindy Campus, Chennai", max_members=5, status="open",
                       expires_at=now + timedelta(hours=6), created_at=now - timedelta(minutes=35),
                       expire_after_minutes=60)
    db.session.add(g_own)
    db.session.flush()
    m = add_member(g_own, primary, is_owner=True)
    add_items(g_own, m, rolls, [("Paneer Tikka Roll", 1), ("Masala Lemonade", 1)])

    # 2) Open group on campus — anyone can join via code FEAST25.
    burger = rest["Burger Barn"]
    g_feast = GroupOrder(code="FEAST25", title="Friday Night Burger Feast", owner_id=rohan.id,
                         restaurant_id=burger.id, campus="Guindy Campus, Chennai", max_members=5, status="open",
                         expires_at=now + timedelta(hours=4, minutes=20), created_at=now - timedelta(minutes=50),
                         expire_after_minutes=60)
    db.session.add(g_feast)
    db.session.flush()
    m1 = add_member(g_feast, rohan, is_owner=True)
    add_items(g_feast, m1, burger, [("Double Crunch Chicken Burger", 1), ("Loaded Peri Peri Fries", 1)])
    m2 = add_member(g_feast, kabir)
    add_items(g_feast, m2, burger, [("Peri Peri Paneer Burger", 1), ("Choco Lava Brownie", 1)])

    # 3) Open group on campus — momo run.
    wok = rest["Wok This Way"]
    g_momo = GroupOrder(code="MOMO24", title="Late Night Momo Run", owner_id=diya.id, restaurant_id=wok.id,
                        campus="Guindy Campus, Chennai", max_members=4, status="open",
                        expires_at=now + timedelta(hours=2, minutes=45), created_at=now - timedelta(minutes=20),
                        expire_after_minutes=45)
    db.session.add(g_momo)
    db.session.flush()
    m3 = add_member(g_momo, diya, is_owner=True)
    add_items(g_momo, m3, wok, [("Steamed Veg Momos (6 pc)", 2), ("Chilli Paneer Dry", 1)])

    # 4) Open group — cafe study sprint.
    cafe = rest["Mocha Muse Cafe"]
    g_study = GroupOrder(code="STUDY10", title="Study Sprint Fuel", owner_id=ananya.id, restaurant_id=cafe.id,
                         campus="Guindy Campus, Chennai", max_members=6, status="open",
                         expires_at=now + timedelta(hours=7, minutes=10), created_at=now - timedelta(minutes=70),
                         expire_after_minutes=60)
    db.session.add(g_study)
    db.session.flush()
    m4 = add_member(g_study, ananya, is_owner=True)
    add_items(g_study, m4, cafe, [("Cold Coffee with Ice Cream", 1), ("Belgian Chocolate Brownie", 1)])
    db.session.flush()
    return g_own, g_feast, g_momo, g_study


def _reconcile_students(students, primary, primary_orders, group_order_id):
    now = utcnow()
    # Primary: target lifetime 1120 (Gold tier) with bonus + historical redemptions.
    current_lifetime = primary.lifetime_points or 0
    bonus = max(0, 1120 - current_lifetime)
    if bonus:
        tx = award_points(primary, bonus, "bonus", "Campus Kickoff challenge bonus")
        tx.created_at = now - timedelta(days=14)
    # Simulate previously redeemed vouchers so the demo shows redemption history.
    used_codes = ["CPR-DEMO01", "CPR-DEMO02", "CPR-DEMO03", "CPR-DEMO04"]
    code_i = 0
    while (primary.reward_points or 0) > 560 and code_i < len(used_codes):
        balance = primary.reward_points
        reward = None
        for rid in ("party150", "feast100", "meal50", "snack25"):
            r = next(x for x in REWARD_CATALOG if x["id"] == rid)
            if balance - r["points"] >= 140:
                reward = r
                break
        if not reward:
            break
        primary.reward_points -= reward["points"]
        created = now - timedelta(days=7 + code_i * 9)
        red = RewardRedemption(
            user_id=primary.id, reward_id=reward["id"], title=reward["title"], points_cost=reward["points"],
            code=used_codes[code_i], discount_value=reward["discount_value"], min_order=reward["min_order"],
            is_used=True, created_at=created, used_at=created + timedelta(days=1),
        )
        db.session.add(red)
        tx = RewardTransaction(user_id=primary.id, points=-reward["points"], type="redemption",
                               title=f"Redeemed · {reward['title']}", created_at=created)
        db.session.add(tx)
        code_i += 1

    # Referral history for Aarav
    ref1 = Referral(referrer_id=primary.id, referee_name="Diya Patel", referee_email="diya@campuspass.in",
                    status="joined", reward_points=100, created_at=now - timedelta(days=75),
                    joined_at=now - timedelta(days=74))
    ref2 = Referral(referrer_id=primary.id, referee_name="Nikhil Verma", referee_email="nikhil.v@example.com",
                    status="pending", reward_points=100, created_at=now - timedelta(days=3))
    ref3 = Referral(referrer_id=primary.id, referee_name="Sara Khan", referee_email="sara.k@example.com",
                    status="pending", reward_points=100, created_at=now - timedelta(days=1))
    db.session.add_all([ref1, ref2, ref3])
    primary.referred_by = None

    # Other students: top up history so leaderboard numbers feel earned.
    for s in students[1:]:
        lifetime = s.lifetime_points or 0
        balance = s.reward_points or 0
        tx = RewardTransaction(user_id=s.id, points=lifetime, type="bonus",
                               title="CampusPass rewards & challenges", created_at=now - timedelta(days=20))
        db.session.add(tx)
        diff = lifetime - balance
        if diff > 0:
            db.session.add(RewardRedemption(
                user_id=s.id, reward_id="meal50", title="Meal on us", points_cost=diff,
                code=f"CPR-{s.id:03d}HIST", discount_value=50, min_order=149, is_used=True,
                created_at=now - timedelta(days=11), used_at=now - timedelta(days=10),
            ))
            db.session.add(RewardTransaction(
                user_id=s.id, points=-diff, type="redemption", title="Redeemed · Meal on us",
                created_at=now - timedelta(days=11),
            ))
        s.reward_points = balance
        s.lifetime_points = lifetime

    # Historical subscription savings for other active subscribers
    for sub in StudentSubscription.query.filter(StudentSubscription.user_id != primary.id).all():
        if sub.status == "active":
            sub.orders_used = min(14, max(2, (utcnow() - sub.started_at).days // 3))
            sub.savings_total = sub.orders_used * (18 + sub.plan.discount_percent * 2)

    db.session.flush()


def _seed_rewards(students, primary):
    challenges = [
        Challenge(title="Order any meal today", description="Place one order today and fuel your study session.",
                  type="daily", target=1, reward_points=20, metric="orders", icon="flame", sort_order=1),
        Challenge(title="Go green with a veg meal", description="Order a fully vegetarian meal today.",
                  type="daily", target=1, reward_points=30, metric="veg", icon="leaf", sort_order=2),
        Challenge(title="Budget bite under ₹150", description="Complete any order for ₹150 or less today.",
                  type="daily", target=1, reward_points=25, metric="budget_lunch", icon="wallet", sort_order=3),
        Challenge(title="Three-meal streak", description="Place 3 orders this week — assignments need fuel.",
                  type="weekly", target=3, reward_points=100, metric="orders", icon="trophy", sort_order=4),
        Challenge(title="Campus food explorer", description="Order from 2 different restaurants this week.",
                  type="weekly", target=2, reward_points=60, metric="explore", icon="compass", sort_order=5),
        Challenge(title="Group feast", description="Be part of a settled group order with 2+ friends this week.",
                  type="weekly", target=1, reward_points=120, metric="group", icon="users", sort_order=6),
    ]
    for ch in challenges:
        db.session.add(ch)
    db.session.flush()

    # Aarav has already claimed his "Order any meal today" challenge.
    order_challenge = challenges[0]
    prog = compute_progress(primary, order_challenge)
    if prog["completed"]:
        db.session.add(ChallengeClaim(user_id=primary.id, challenge_id=order_challenge.id,
                                      period_key=prog["period_key"], claimed_at=utcnow() - timedelta(minutes=10)))
    db.session.flush()
    return challenges


def _seed_notifications(primary, group_order_id):
    now = utcnow()
    items = [
        ("Your CampusPass Plus is active", "10% extra off, free delivery above ₹99 and 2x points are live on your account.", "sparkles", False, 2),
        ("Rohan invited you to a group order", "Friday Night Burger Feast is open. Join with code FEAST25 before it expires.", "users", False, 12),
        ("Weekend deal unlocked: 20% off", "Use NIGHT20 on orders above ₹249. Perfect for tonight's study sprint.", "tag", False, 60),
        ("You're Silver tier", "520 more lifetime points to reach Gold and unlock surprise campus drops.", "award", True, 300),
    ]
    for title, body, icon, read, mins in items:
        db.session.add(Notification(user_id=primary.id, title=title, body=body, icon=icon,
                                    is_read=read, created_at=now - timedelta(minutes=mins)))


def seed_database():
    """Create all tables and populate the complete demo dataset."""
    db.drop_all()
    db.create_all()

    admin, partner_users, students, primary = _seed_users()
    db.session.flush()
    restaurants = _seed_restaurants(partner_users)
    deals = _seed_deals(restaurants)
    plans = _seed_plans()
    _seed_subscriptions(students, plans)
    db.session.flush()

    primary_orders, group_order_id = _seed_primary_and_group_orders(students, restaurants, primary)
    _seed_other_orders(students, restaurants, primary, group_order_id)
    _seed_open_groups(students, restaurants, primary)
    _reconcile_students(students, primary, primary_orders, group_order_id)
    _seed_rewards(students, primary)
    _seed_notifications(primary, group_order_id)
    db.session.commit()

    print("CampusPass demo database seeded:")
    print(f"  Students: {User.query.filter_by(role='student').count()} | Restaurants: {Restaurant.query.count()} | "
          f"Menu items: {MenuItem.query.count()} | Orders: {Order.query.count()} | Deals: {Deal.query.count()}")
    print("  Demo logins (password: demo1234):")
    print("    Student  -> aarav@campuspass.in")
    print("    Partner  -> partner@campuspass.in")
    print("    Admin    -> admin@campuspass.in")
