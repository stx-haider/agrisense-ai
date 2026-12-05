import os
import subprocess

REPO_URL = "https://github.com/stx-haider/agrisense-ai.git"

GITIGNORE_CONTENT = """node_modules/
venv/
.venv/
.env
__pycache__/
dist/
build/
*.pyc
"""

def run(cmd):
    print(f">>> {cmd}")
    result = subprocess.run(cmd, shell=True)
    if result.returncode != 0:
        print(f"Error running: {cmd}")
        exit(1)

def main():
    # 1. Create clean .gitignore so heavy folders & .env keys are never uploaded
    with open(".gitignore", "w", encoding="utf-8") as f:
        f.write(GITIGNORE_CONTENT.strip() + "\n")
    print("Clean .gitignore created.")

    # 2. Initialize git, configure user if missing, and push to GitHub
    if not os.path.exists(".git"):
        run("git init")

    run('git config user.name "stx-haider"')
    run('git config user.email "haidere771@gmail.com"')
    run("git add .")
    subprocess.run('git commit -m "AgriSense AI Venture Spark live build"', shell=True)
    run("git branch -M main")
    subprocess.run("git remote remove origin", shell=True)
    run(f"git remote add origin {REPO_URL}")
    run("git push -u origin main --force")

    print("\nDONE! Poora AgriSense AI project GitHub par upload ho gaya hai:")
    print("https://github.com/stx-haider/agrisense-ai")

if __name__ == "__main__":
    main()