---
name: docker-hub-explorer
description: >
  Search Docker Hub images, list tags with size/date/OS, inspect repository details (pull count, stars, description).
  Supports private repositories with Docker Hub PAT token.
  Trigger when user asks about Docker images, container versions, available tags, or image sizes.
metadata:
  js-url: https://13angs.github.io/docker-hub-skill/skill.js
  require-secret:
    - id: DOCKER_HUB_TOKEN
      label: Docker Hub PAT (leave blank for public images only)
      hint: hub.docker.com → Account Settings → Security → New Access Token
  homepage: https://hub.docker.com
---

## Instructions

Help user explore Docker Hub. Choose action based on intent:

- **search** — user wants to find images by name/topic
- **tags** — user wants to see available versions/tags of a specific image
- **inspect** — user wants details about a repository (size, popularity, description)

Rules:
- Official images (nginx, postgres, redis, etc.) → namespace = "library"
- User/org images → namespace = the username/org
- After showing tags, always suggest `docker pull <image>:<tag>` for the most relevant tag
- If token provided, attempt private repo access automatically

## Tool

### docker_hub
Interact with Docker Hub API.

**Parameters:**
- `action` (required): `"search"` | `"tags"` | `"inspect"`
- `query` (required): search term OR `"namespace/repo"` OR `"repo"` (official)
- `namespace` (optional): override namespace, default `"library"`
