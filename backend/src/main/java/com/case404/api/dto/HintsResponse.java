package com.case404.api.dto;

import java.util.List;

/** Every hint of a case. For the author or an ADMIN ONLY: players get one hint at a time. */
public record HintsResponse(List<String> hints) {
}
