#!/usr/bin/env bash
# Starts rosbridge limited to the topics the dashboard reads.
# rosbridge has no authentication: only these topics are reachable, and no
# services or parameters. Arm, chassis and e-stop topics are not exposed.
set -euo pipefail
source /opt/ros/noetic/setup.bash

# Override with DASHBOARD_TOPICS="[...]" to change the list without rebuilding.
TOPICS="${DASHBOARD_TOPICS:-[/robot/pose, /boya/state, /robot_audio/playing, /navigation_feedback, /live/status, /live/conversation, /camera/color/image_raw/compressed]}"
# An empty list ("[]") switches rosbridge's filter off and allows everything,
# so services and parameters get a pattern that matches nothing.
NOTHING="[/masar_dashboard_none]"

exec roslaunch --wait rosbridge_server rosbridge_websocket.launch \
  port:="${DASHBOARD_BRIDGE_PORT:-9090}" \
  topics_glob:="$TOPICS" \
  services_glob:="$NOTHING" \
  params_glob:="$NOTHING"
