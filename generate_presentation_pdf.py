import os
import base64
import subprocess

# Paths
image_path = r"C:\Users\Darshan\.gemini\antigravity\brain\f936e963-f2bb-49a1-b9aa-ea5c341f210f\.user_uploaded\media_1790184827621.png"
html_path = r"C:\Users\Darshan\Documents\antigravity\ProjectALMA\presentation_doc.html"
pdf_path = r"C:\Users\Darshan\Documents\antigravity\ProjectALMA\ALMAconnect_Presentation_Summary.pdf"
edge_path = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

# Read image as base64
with open(image_path, "rb") as f:
    b64_image = base64.b64encode(f.read()).decode("utf-8")

html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>ALMAconnect Presentation Summary</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
    
    @page {{
      size: A4;
      margin: 12mm 14mm 12mm 14mm;
    }}
    
    * {{
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }}
    
    body {{
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.55;
      font-size: 13px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }}
    
    .header {{
      border-bottom: 2px solid #2563eb;
      padding-bottom: 12px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }}
    
    .header-left h1 {{
      font-size: 22px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.5px;
    }}
    
    .header-left p {{
      font-size: 12px;
      color: #64748b;
      margin-top: 3px;
    }}
    
    .badge {{
      display: inline-block;
      padding: 4px 10px;
      background: #eff6ff;
      color: #1d4ed8;
      font-weight: 700;
      font-size: 11px;
      border-radius: 9999px;
      border: 1px solid #bfdbfe;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }}
    
    .intro-speech {{
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 4px solid #3b82f6;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 14px;
      font-style: italic;
      color: #334155;
      font-size: 12.5px;
    }}
    
    h2.section-title {{
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin: 14px 0 8px 0;
      display: flex;
      align-items: center;
      gap: 6px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }}
    
    h2.section-title .number-badge {{
      background: #2563eb;
      color: #ffffff;
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 4px;
      font-weight: 700;
    }}
    
    .card {{
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 12px;
    }}
    
    .problem-box {{
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-left: 4px solid #ef4444;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 10px;
    }}
    
    .problem-box h4 {{
      color: #991b1b;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 4px;
      text-transform: uppercase;
    }}
    
    .solution-box {{
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 4px solid #22c55e;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 12px;
    }}
    
    .solution-box h4 {{
      color: #166534;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 3px;
      text-transform: uppercase;
    }}
    
    /* Tables */
    table.tech-table {{
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 14px 0;
      font-size: 12px;
    }}
    
    table.tech-table th {{
      background: #0f172a;
      color: #ffffff;
      text-align: left;
      padding: 7px 10px;
      font-weight: 600;
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }}
    
    table.tech-table td {{
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
    }}
    
    table.tech-table tr:nth-child(even) {{
      background: #f8fafc;
    }}
    
    table.tech-table td.layer-name {{
      font-weight: 700;
      color: #1e40af;
      width: 25%;
    }}
    
    /* Bullet points */
    ul.point-list {{
      list-style-type: none;
      padding-left: 0;
      margin: 6px 0;
    }}
    
    ul.point-list li {{
      position: relative;
      padding-left: 18px;
      margin-bottom: 5px;
      color: #334155;
      font-size: 12.5px;
    }}
    
    ul.point-list li::before {{
      content: "•";
      position: absolute;
      left: 4px;
      top: -1px;
      color: #2563eb;
      font-size: 16px;
      font-weight: bold;
    }}
    
    .metric-pill {{
      display: inline-block;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      padding: 3px 8px;
      border-radius: 4px;
      font-weight: 700;
      font-size: 12px;
      margin: 4px 0;
    }}
    
    .qa-box {{
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0284c7;
      border-radius: 6px;
      padding: 10px 14px;
      margin: 10px 0;
    }}
    
    .qa-box .question {{
      font-weight: 700;
      color: #0f172a;
      font-size: 13px;
      margin-bottom: 6px;
    }}
    
    .qa-box .answer {{
      color: #334155;
      font-size: 12.5px;
      line-height: 1.5;
    }}
    
    .avoid-break {{
      page-break-inside: avoid;
      break-inside: avoid;
    }}
    
    .page-break {{
      page-break-before: always;
      break-before: page;
    }}
    
    /* Image container */
    .image-section {{
      margin-top: 14px;
      border: 1px solid #334155;
      background: #0f172a;
      border-radius: 8px;
      padding: 12px;
      text-align: center;
      page-break-inside: avoid;
    }}
    
    .image-section h3 {{
      color: #f8fafc;
      font-size: 13px;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-weight: 700;
    }}
    
    .image-section img {{
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
    }}
  </style>
</head>
<body>

  <!-- HEADER -->
  <div class="header">
    <div class="header-left">
      <h1>ALMAconnect: AI-Powered Career Ecosystem</h1>
      <p>Technical Presentation Script & Architecture Defense Document</p>
    </div>
    <div>
      <span class="badge">Presentation Guide</span>
    </div>
  </div>

  <!-- INTRO SPEECH -->
  <div class="intro-speech">
    <strong>Opening Speech:</strong> "Good morning / afternoon. Today, I will present an AI-powered student career acceleration and alumni networking ecosystem."
  </div>

  <!-- CORE PROBLEMS & SOLUTION -->
  <div class="avoid-break">
    <h2 class="section-title"><span class="number-badge">01</span> Core Institution Challenges & Platform Solution</h2>
    
    <div class="problem-box">
      <h4>Two Major Problems in Engineering Institutions:</h4>
      <ul class="point-list">
        <li><strong>Uncertainty in Job Readiness:</strong> Students are unsure if their skills and academic profile are good enough for industry jobs.</li>
        <li><strong>Disconnected Alumni Knowledge:</strong> Current students cannot easily learn from or interact with alumni who already work at top tech companies.</li>
      </ul>
    </div>

    <div class="solution-box">
      <h4>The Engineered Solution:</h4>
      <p><strong>AI-Powered Alumni & Smart Placement Ecosystem:</strong> An integrated platform connecting students with alumni mentors, paired with machine learning models that evaluate placement probability, analyze resumes, and construct personalized skill roadmaps.</p>
    </div>
  </div>

  <!-- PLATFORM ARCHITECTURE & TECH STACK -->
  <div class="avoid-break">
    <h2 class="section-title"><span class="number-badge">02</span> System Architecture & Technologies Used</h2>
    <p style="margin-bottom: 6px; font-size: 12px; color: #475569;">Here is how a student experiences this platform across its full technology stack:</p>
    
    <table class="tech-table">
      <thead>
        <tr>
          <th>System Layer</th>
          <th>Technologies Used</th>
          <th>Role & Functionality</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="layer-name">Frontend</td>
          <td>React 18, Vite, Lucide Icons, Responsive CSS</td>
          <td>Single-page interactive interface with fast client rendering and mobile responsiveness.</td>
        </tr>
        <tr>
          <td class="layer-name">Backend API</td>
          <td>Node.js, Express.js</td>
          <td>Handles REST API endpoints, secure authentication, and database requests.</td>
        </tr>
        <tr>
          <td class="layer-name">Real-Time Layer</td>
          <td>Socket.io</td>
          <td>Instant 1-on-1 student-alumni chat, real-time alerts, and live typing notifications.</td>
        </tr>
        <tr>
          <td class="layer-name">Database</td>
          <td>MongoDB & Mongoose ODM</td>
          <td>Flexible document database for user profiles, mentorship requests, and benchmark data.</td>
        </tr>
        <tr>
          <td class="layer-name">ML Engine</td>
          <td>Python, Scikit-Learn, XGBoost</td>
          <td>Powers the Machine Learning models for placement prediction and resume classification.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- PART 1: CAMPUS PLACEMENT PREDICTOR -->
  <div class="card avoid-break">
    <h2 class="section-title" style="margin-top: 0;"><span class="number-badge">PART 1</span> Campus Placement Predictor</h2>
    
    <div style="margin-bottom: 8px;">
      <strong>The Problem:</strong> Placement results depend on many connected factors—such as CGPA, internships, backlogs, and branch of study—so simple prediction models may not be accurate enough.
    </div>

    <div style="margin-bottom: 8px;">
      <strong>The Solution & Model Architecture:</strong>
      <ul class="point-list">
        <li>Built a <strong>Soft Voting Ensemble Classifier</strong> combining <strong>Random Forest</strong> and <strong>XGBoost</strong>.</li>
        <li><strong>Random Forest:</strong> Combines many decision trees to make stable predictions and reduce variance.</li>
        <li><strong>XGBoost:</strong> Learns sequentially from previous errors to minimize bias and improve accuracy.</li>
        <li><strong>Soft Voting Mechanism:</strong> Combines both models by calculating the weighted average of placement probabilities to give the final prediction.</li>
      </ul>
    </div>

    <div style="margin-bottom: 8px;">
      <strong>Data Preprocessing & Training:</strong>
      <ul class="point-list">
        <li><strong>Features Used:</strong> CGPA, age, internships, backlogs, gender, and branch of study.</li>
        <li><strong>Transformations:</strong> Numerical values standardized using <code>StandardScaler</code>; categorical fields converted using machine-readable one-hot encoding.</li>
        <li><strong>Dataset:</strong> Trained on <strong>2,966 engineering student records</strong> with an <strong>80/20 train-test split</strong> and <strong>5-fold cross-validation</strong>.</li>
      </ul>
    </div>

    <div>
      <strong>Model Performance:</strong>
      <span class="metric-pill">Test Accuracy: 84.87%</span>
      <span class="metric-pill" style="background:#eff6ff; color:#1e40af; border-color:#bfdbfe;">ROC-AUC: 0.9109</span>
      <span class="metric-pill" style="background:#faf5ff; color:#6b21a8; border-color:#e9d5ff;">Precision: 92.00%</span>
    </div>
  </div>

  <!-- PAGE BREAK FOR CLEAN SECTIONS -->
  <div class="page-break"></div>

  <!-- PART 2: RESUME CLASSIFIER & BUILDER -->
  <div class="card avoid-break">
    <h2 class="section-title" style="margin-top: 0;"><span class="number-badge">PART 2</span> Resume Domain Classifier & ATS Analyzer</h2>

    <div style="margin-bottom: 8px;">
      <strong>1. ML Domain Classification:</strong>
      <ul class="point-list">
        <li>Reads a student's resume and automatically identifies their main technical domain (e.g., Data Science, Java Development, DevOps, Web Development).</li>
        <li>Uses <strong>TF-IDF Vectorization</strong> to understand important words and phrases.</li>
        <li>Uses regularized <strong>Logistic Regression</strong> to classify the resume into one of <strong>25 job domains</strong>.</li>
        <li><strong>Dataset & Performance:</strong> Trained on <strong>962 resumes</strong>, achieving <strong>98.96% accuracy</strong>.</li>
        <li><strong>Real-Time Latency:</strong> Delivers predictions in <strong>under 15 milliseconds</strong>.</li>
        <li>Compares the resume with domain profiles to show how well the student matches their chosen field.</li>
      </ul>
    </div>

    <div style="margin-bottom: 8px;">
      <strong>2. Client-Side Resume Analyzer (Zero Server Upload):</strong>
      <ul class="point-list">
        <li>Processes resumes directly in the student's browser using <strong>PDF.js</strong> for PDF files and <strong>Mammoth.js</strong> for DOCX files.</li>
        <li>Guarantees complete data privacy because student files are never uploaded or stored on an external server.</li>
      </ul>
    </div>

    <div style="margin-bottom: 8px;">
      <strong>3. Five-Pillar ATS Scoring Algorithm (Score out of 100):</strong>
      <ul class="point-list">
        <li><strong>Strong action words:</strong> Evaluates impactful verbs (e.g., engineered, optimized, spearheaded).</li>
        <li><strong>Measurable achievements:</strong> Detects quantifiable statistics, metrics, and percentages.</li>
        <li><strong>Required sections:</strong> Checks presence of Education, Experience, Skills, and Projects.</li>
        <li><strong>Relevant domain keywords:</strong> Measures keyword density against the target job profile.</li>
        <li><strong>Proper formatting:</strong> Validates length hygiene, contact information, and clean layout.</li>
      </ul>
    </div>

    <div>
      <strong>4. Interactive Resume Builder:</strong>
      <ul class="point-list">
        <li>Students can build an ATS-compliant resume from scratch using live templates: <em>Classic</em>, <em>Modern</em>, and <em>Minimal</em>.</li>
        <li>Updates instantly with real-time preview and exports as a clean, ATS-friendly PDF.</li>
      </ul>
    </div>
  </div>

  <!-- PART 3: SKILL GAP DETECTION SYSTEM -->
  <div class="card avoid-break">
    <h2 class="section-title" style="margin-top: 0;"><span class="number-badge">PART 3</span> Skill Gap Detection System & Adaptive Roadmap</h2>

    <div style="margin-bottom: 8px;">
      <strong>Purpose & Workflow:</strong>
      <ul class="point-list">
        <li>Helps students clearly identify exact skills needed for their dream career role.</li>
        <li><strong>Benchmarking:</strong> If a student wants to become a Cloud DevOps Engineer, the system compares their skills against verified alumni working in similar roles at companies like Google or AWS.</li>
      </ul>
    </div>

    <div style="margin-bottom: 8px;">
      <strong>Three-Tier Skill Hierarchy:</strong>
      <ul class="point-list">
        <li><strong>Foundation Tier:</strong> Git, Linux, SQL, Data Structures & Algorithms.</li>
        <li><strong>Core Skills Tier:</strong> Docker, Kubernetes, CI/CD pipelines, AWS / GCP.</li>
        <li><strong>Advanced Tier:</strong> Terraform, Microservices Architecture, Observability & Monitoring.</li>
      </ul>
    </div>

    <div>
      <strong>Personalized 8-Week Learning Roadmap:</strong>
      <ul class="point-list">
        <li>Finds missing skills and calculates the precise skill-gap percentage.</li>
        <li>Generates an 8-week structured roadmap with weekly milestones, learning resources, and project ideas.</li>
        <li>Includes interactive progress checkboxes—as students complete skills, their <strong>career-readiness score improves dynamically</strong>.</li>
      </ul>
    </div>
  </div>

  <!-- TECHNICAL QUESTIONS / DEFENSE -->
  <div class="avoid-break">
    <h2 class="section-title"><span class="number-badge">03</span> Technical Defense & Evaluator Questions</h2>

    <div class="qa-box">
      <div class="question">Q1: "Why did you use a Soft Voting Ensemble for placement instead of Deep Learning (Neural Networks)?"</div>
      <div class="answer">
        <ul class="point-list" style="margin-top: 4px;">
          <li><strong>Dataset Scale:</strong> Our dataset contains 2,966 records. Neural networks require tens of thousands of records to avoid severe overfitting on tabular data.</li>
          <li><strong>Explainability:</strong> Neural networks act as black boxes. In contrast, Random Forest and XGBoost provide transparent feature importance, helping us understand exactly which factors (such as CGPA or internships) drive placement.</li>
          <li><strong>Tabular Data Superiority:</strong> Tree-based ensembles are scientifically proven to outperform neural networks on structured tabular datasets.</li>
          <li><strong>Synergy & Performance:</strong> By combining Random Forest and XGBoost with Soft Voting, we achieved an exceptional <strong>ROC-AUC score of 0.9109</strong> and <strong>84.87% accuracy</strong> with fast, lightweight inference.</li>
        </ul>
      </div>
    </div>
  </div>

  <!-- SUMMARY IMAGE SECTION AT THE END -->
  <div class="image-section avoid-break">
    <h3>Project Architecture & Metric Summary Matrix</h3>
    <img src="data:image/png;base64,{b64_image}" alt="ALMAconnect Metric Summary Table" />
  </div>

</body>
</html>
"""

# Write HTML file
with open(html_path, "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Generated HTML at {html_path}")

# Run Microsoft Edge headless to print to PDF
cmd = [
    edge_path,
    "--headless",
    "--disable-gpu",
    "--run-all-compositor-stages-before-draw",
    f"--print-to-pdf={pdf_path}",
    html_path
]

print("Running Edge headless command...")
res = subprocess.run(cmd, capture_output=True, text=True)
print(f"Edge exit code: {res.returncode}")
if os.path.exists(pdf_path):
    size = os.path.getsize(pdf_path)
    print(f"Success! PDF created at: {pdf_path} (Size: {size} bytes)")
else:
    print("PDF generation failed. Output:", res.stdout, res.stderr)
