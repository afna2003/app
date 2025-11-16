import requests
import sys
import json
import hashlib
from datetime import datetime

class PasswordManagerAPITester:
    def __init__(self, base_url="https://lockvault-4.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        default_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            default_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            default_headers.update(headers)

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        print(f"   Method: {method}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=default_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=default_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=default_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=default_headers)

            print(f"   Status: {response.status_code}")
            
            success = response.status_code == expected_status
            
            if success:
                try:
                    response_data = response.json()
                    self.log_test(name, True)
                    return True, response_data
                except:
                    self.log_test(name, True)
                    return True, {}
            else:
                try:
                    error_data = response.json()
                    self.log_test(name, False, f"Expected {expected_status}, got {response.status_code}. Error: {error_data}")
                except:
                    self.log_test(name, False, f"Expected {expected_status}, got {response.status_code}. Response: {response.text}")
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def hash_password(self, password):
        """Hash password using SHA-256 (same as frontend)"""
        return hashlib.sha256(password.encode()).hexdigest()

    def test_user_registration(self):
        """Test user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        test_email = f"test_user_{timestamp}@example.com"
        test_password = "TestPass123!"
        master_password = "MasterPass123!"
        master_password_hash = self.hash_password(master_password)

        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={
                "email": test_email,
                "password": test_password,
                "master_password_hash": master_password_hash
            }
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user_id']
            self.test_email = test_email
            self.test_password = test_password
            self.master_password_hash = master_password_hash
            return True
        return False

    def test_user_login(self):
        """Test user login"""
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={
                "email": self.test_email,
                "password": self.test_password
            }
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            return True
        return False

    def test_master_password_verification(self):
        """Test master password verification"""
        success, response = self.run_test(
            "Master Password Verification",
            "POST",
            "auth/verify-master-password",
            200,
            data={
                "master_password_hash": self.master_password_hash
            }
        )
        return success and response.get('verified') == True

    def test_create_category(self):
        """Test category creation"""
        success, response = self.run_test(
            "Create Category",
            "POST",
            "categories",
            200,
            data={
                "name": "Test Category",
                "color": "#6366f1"
            }
        )
        
        if success and 'id' in response:
            self.test_category_id = response['id']
            return True
        return False

    def test_get_categories(self):
        """Test getting categories"""
        success, response = self.run_test(
            "Get Categories",
            "GET",
            "categories",
            200
        )
        return success and isinstance(response, list)

    def test_create_password(self):
        """Test password creation"""
        # Simulate encrypted password (in real app, this would be encrypted client-side)
        encrypted_password = "encrypted_test_password_123"
        
        success, response = self.run_test(
            "Create Password",
            "POST",
            "passwords",
            200,
            data={
                "title": "Test Password",
                "username": "testuser",
                "encrypted_password": encrypted_password,
                "url": "https://example.com",
                "notes": "Test notes",
                "category_id": getattr(self, 'test_category_id', None),
                "expiry_days": 90
            }
        )
        
        if success and 'id' in response:
            self.test_password_id = response['id']
            return True
        return False

    def test_get_passwords(self):
        """Test getting passwords"""
        success, response = self.run_test(
            "Get Passwords",
            "GET",
            "passwords",
            200
        )
        return success and isinstance(response, list)

    def test_get_single_password(self):
        """Test getting a single password"""
        if not hasattr(self, 'test_password_id'):
            self.log_test("Get Single Password", False, "No password ID available")
            return False
            
        success, response = self.run_test(
            "Get Single Password",
            "GET",
            f"passwords/{self.test_password_id}",
            200
        )
        return success and 'id' in response

    def test_update_password(self):
        """Test password update"""
        if not hasattr(self, 'test_password_id'):
            self.log_test("Update Password", False, "No password ID available")
            return False
            
        success, response = self.run_test(
            "Update Password",
            "PUT",
            f"passwords/{self.test_password_id}",
            200,
            data={
                "title": "Updated Test Password",
                "notes": "Updated notes"
            }
        )
        return success

    def test_delete_password(self):
        """Test password deletion"""
        if not hasattr(self, 'test_password_id'):
            self.log_test("Delete Password", False, "No password ID available")
            return False
            
        success, response = self.run_test(
            "Delete Password",
            "DELETE",
            f"passwords/{self.test_password_id}",
            200
        )
        return success

    def test_delete_category(self):
        """Test category deletion"""
        if not hasattr(self, 'test_category_id'):
            self.log_test("Delete Category", False, "No category ID available")
            return False
            
        success, response = self.run_test(
            "Delete Category",
            "DELETE",
            f"categories/{self.test_category_id}",
            200
        )
        return success

    def test_invalid_auth(self):
        """Test invalid authentication"""
        # Save current token
        original_token = self.token
        self.token = "invalid_token"
        
        success, response = self.run_test(
            "Invalid Authentication",
            "GET",
            "passwords",
            401
        )
        
        # Restore token
        self.token = original_token
        return success

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Password Manager API Tests")
        print(f"📍 Base URL: {self.base_url}")
        print("=" * 60)

        # Authentication tests
        if not self.test_user_registration():
            print("❌ Registration failed, stopping tests")
            return False

        if not self.test_user_login():
            print("❌ Login failed, stopping tests")
            return False

        if not self.test_master_password_verification():
            print("❌ Master password verification failed")

        # Category tests
        self.test_create_category()
        self.test_get_categories()

        # Password tests
        self.test_create_password()
        self.test_get_passwords()
        self.test_get_single_password()
        self.test_update_password()

        # Cleanup tests
        self.test_delete_password()
        self.test_delete_category()

        # Security tests
        self.test_invalid_auth()

        # Print results
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        print(f"✅ Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print("⚠️  Some tests failed. Check the details above.")
            return False

def main():
    tester = PasswordManagerAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())