
-- Create FAQs table
CREATE TABLE IF NOT EXISTS faqs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Create Registrations table
CREATE TABLE IF NOT EXISTS registrations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  cnic TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  program TEXT NOT NULL,
  id_number TEXT UNIQUE NOT NULL,
  id_image TEXT, -- Base64 or URL
  registration_date TEXT NOT NULL,
  is_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Sample Data for FAQs
INSERT INTO faqs (question, answer) VALUES 
('What is the total duration of the courses?', 'Most of our professional IT courses range from 6 to 12 months, depending on the complexity of the program.'),
('Is there any age limit to apply?', 'We believe in education for all. There is no strict age limit, though most programs require basic computer literacy.'),
('Are certificates recognized internationally?', 'Yes, our alumni work in top global firms and use their portfolios to secure remote freelance work worldwide.'),
('Can I take multiple courses simultaneously?', 'To ensure quality learning, we recommend focusing on one major program at a time.');
