# rosbridge for the Masar dashboard (ROS 1 Noetic, arm64 or amd64).
FROM ros:noetic-ros-base
RUN apt-get update \
 && apt-get install -y --no-install-recommends ros-noetic-rosbridge-server \
 && rm -rf /var/lib/apt/lists/*
COPY start.sh /start.sh
CMD ["bash", "/start.sh"]
