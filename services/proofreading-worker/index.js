import fastify from 'fastify'
import { proofreadBookText } from '@qalam/proofreading'
import zod from 'zod'

const server = fastify({ logger: true })

const analyzeSchema = zod.object({
  text: zod.string().min(1),
  styleGuide: zod.object({
    virastarEnabled: zod.boolean().default(true),
    compoundsEnabled: zod.boolean().default(true),
    protectedTerms: zod.array(zod.string()).default([]),
  }).default({}),
  options: zod.object({
    maxSuggestions: zod.number().default(50),
  }).default({}),
})

server.post('/analyze', {
  schema: {
    body: analyzeSchema,
  },
}, async (request, reply) => {
  try {
    const { text, styleGuide, options } = request.body
    const suggestions = proofreadBookText({ text }, styleGuide, {
      virastarEnabled: styleGuide.virastarEnabled,
      compoundsEnabled: styleGuide.compoundsEnabled,
      protectedTerms: styleGuide.protectedTerms,
    })

    // Filter to maxSuggestions
    const limited = suggestions.slice(0, options.maxSuggestions ?? 50)

    return reply.code(200).send({
      success: true,
      data: {
        suggestions: limited,
        totalCount: suggestions.length,
        analyzedAt: new Date().toISOString(),
      },
    })
  } catch (error) {
    server.log.error(error)
    return reply.code(500).send({
      success: false,
      error: error.message,
    })
  }
})

;(async () => {
  try {
    await server.listen({ port: 5000 })
    server.log.info(`Proofreading worker running at http://localhost:5000`)
  } catch (err) {
    server.log.error(err)
    process.exit(1)
  }
})()

export default server