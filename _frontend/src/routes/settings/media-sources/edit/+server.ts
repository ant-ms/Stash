import { error } from "@sveltejs/kit"

import prisma from "$lib/server/prisma"

import type { RequestHandler } from "./$types"

export const POST: RequestHandler = async ({ request }) => {
    const body = await request.json()
    if (!body.id) throw error(400)

    if (body.attribute) {
        await prisma.mediaSource.update({
            where: { id: body.id },
            data: { [body.attribute]: body.value }
        })

        return new Response(null, { status: 200 })
    }

    if (!body.name || !body.baseUrl || !body.searchEndpoint) throw error(400)

    await prisma.mediaSource.update({
        where: { id: body.id },
        data: {
            name: body.name,
            baseUrl: body.baseUrl,
            searchEndpoint: body.searchEndpoint,
            queryParam: body.queryParam ?? "tags",
            pageParam: body.pageParam ?? "page",
            limitParam: body.limitParam ?? "limit",
            authType: body.authType || null,
            username: body.username || null,
            apiKey: body.apiKey || null,
            mapping: body.mapping || "{}",
            ...(typeof body.enabled === "boolean"
                ? { enabled: body.enabled }
                : {})
        }
    })

    return new Response(null, { status: 200 })
}
