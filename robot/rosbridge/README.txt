ROS BRIDGE FOR THE MASAR DASHBOARD

The dashboard can read the robot's ROS 1 topics directly through rosbridge.
This folder builds a small container for the Jetson that exposes only the
topics the dashboard reads:

    /robot/pose            geometry_msgs/PoseStamped   robot position (map frame)
    /boya/state            std_msgs/String (JSON)      microphone state
    /robot_audio/playing   std_msgs/Bool               speaker is playing
    /navigation_feedback   std_msgs/String (JSON)      chassis status (liveness)
    /live/status           std_msgs/String (JSON)      {"agent": "ready"|...}
    /live/conversation     std_msgs/String (JSON)      one conversation turn
    /camera/color/image_raw/compressed                  one frame, only when a story
                                                        step shows the camera view

No ROS services or parameters are exposed. rosbridge has no password, so
anyone on the robot's network can read these topics (and could publish to
them). Keep the robot on a trusted network.

BUILD AND RUN (on the Jetson, next to the realman-master containers)

    docker build -t masar-rosbridge .
    docker run -d --name masar-rosbridge --restart unless-stopped \
      --network host \
      -e ROS_MASTER_URI=http://192.168.10.34:11311 \
      -e ROS_IP=192.168.10.34 \
      masar-rosbridge

The ROS master only exists while the Jetson's Ethernet cable to the robot PC
is connected, because 192.168.10.34 is the Jetson's wired address.

CONNECT THE DASHBOARD

Open the dashboard over http on the robot's network, choose Connect robot,
and enter ws://<jetson address>:9090 (for example ws://10.180.68.120:9090).
No token is needed. The HTTPS GitHub Pages copy can only use wss://, which
needs a TLS certificate in front of rosbridge.

CONVERSATION TURN FORMAT (/live/conversation)

Each message is JSON for one turn. Later messages with the same id update it:

    {"id": "turn-12", "at": 1796810540.6, "question": "Where is the kitchen?",
     "answer": "Follow me.", "state": "answering",
     "targets": ["kitchen"], "route": ["entrance", "kitchen"]}

state: listening, thinking, answering, done, interrupted, failed.
targets and route use node names from public/dashboard/map.json.
